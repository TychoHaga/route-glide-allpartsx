import { supabase } from "@/integrations/supabase/client";
import { logger } from '@/utils/logger';

export interface OfflineQueueItem {
  id?: string;
  type: 'create' | 'update' | 'delete';
  table: string;
  data: any;
  timestamp: number;
  retryCount: number;
}

export class OfflineDataService {
  private static instance: OfflineDataService;
  private db: IDBDatabase | null = null;
  private isOnline: boolean = navigator.onLine;
  private syncInProgress: boolean = false;
  private initPromise: Promise<void> | null = null;
  private isInitialized: boolean = false;

  private constructor() {
    this.initPromise = this.initializeOfflineHandling();
  }

  static getInstance(): OfflineDataService {
    if (!OfflineDataService.instance) {
      OfflineDataService.instance = new OfflineDataService();
    }
    return OfflineDataService.instance;
  }

  private async initializeOfflineHandling(): Promise<void> {
    try {
      // Initialize IndexedDB
      await this.openDatabase();
      this.isInitialized = true;

      // Listen for online/offline events
      window.addEventListener('online', () => {
        logger.log('[OfflineData] Back online, starting sync');
        this.isOnline = true;
        this.syncOfflineData();
      });

      window.addEventListener('offline', () => {
        logger.log('[OfflineData] Gone offline');
        this.isOnline = false;
      });

      // Initial sync if online
      if (this.isOnline) {
        setTimeout(() => this.syncOfflineData(), 1000);
      }
    } catch (error) {
      console.error('[OfflineData] Failed to initialize:', error);
      throw error;
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) {
      await this.initPromise;
    } else {
      throw new Error('Initialization not started');
    }
  }

  private async openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AllPartsOfflineDB', 3);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBRequest).result;
        
        // Create stores if they don't exist
        if (!db.objectStoreNames.contains('queue')) {
          const queueStore = db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
          queueStore.createIndex('timestamp', 'timestamp');
          queueStore.createIndex('table', 'table');
        }
        
        if (!db.objectStoreNames.contains('cache')) {
          const cacheStore = db.createObjectStore('cache', { keyPath: 'key' });
          cacheStore.createIndex('timestamp', 'timestamp');
        }
        
        if (!db.objectStoreNames.contains('locations')) {
          db.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
        }
        
        if (!db.objectStoreNames.contains('photos')) {
          db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        }
        
        // Add geocoding cache store for offline geocoding
        if (!db.objectStoreNames.contains('geocoding')) {
          const geocodingStore = db.createObjectStore('geocoding', { keyPath: 'coords' });
          geocodingStore.createIndex('timestamp', 'timestamp');
        }
      };
    });
  }

  // Add operation to offline queue
  async queueOperation(
    type: OfflineQueueItem['type'],
    table: string,
    data: any
  ): Promise<void> {
    if (!this.db) await this.openDatabase();
    
    const item: OfflineQueueItem = {
      type,
      table,
      data,
      timestamp: Date.now(),
      retryCount: 0
    };

    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['queue'], 'readwrite');
      const store = transaction.objectStore('queue');
      const request = store.add(item);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        logger.log(`[OfflineData] Queued ${type} operation for ${table}`);
        resolve();
      };
    });
  }

  // Execute operation (online or queue for offline)
  async executeOperation(
    type: OfflineQueueItem['type'],
    table: string,
    data: any
  ): Promise<any> {
    if (this.isOnline && navigator.onLine) {
      try {
        return await this.executeSupabaseOperation(type, table, data);
      } catch (error) {
        logger.log('[OfflineData] Online operation failed, queuing for offline');
        await this.queueOperation(type, table, data);
        throw error;
      }
    } else {
      await this.queueOperation(type, table, data);
      throw new Error('Offline - operatie wordt gesynchroniseerd zodra verbinding hersteld is');
    }
  }

  private async executeSupabaseOperation(
    type: OfflineQueueItem['type'],
    table: string,
    data: any
  ): Promise<any> {
    switch (type) {
      case 'create':
        const { data: createData, error: createError } = await (supabase as any)
          .from(table)
          .insert(data)
          .select();
        if (createError) throw createError;
        return createData;

      case 'update':
        const { data: updateData, error: updateError } = await (supabase as any)
          .from(table)
          .update(data.updates)
          .eq('id', data.id)
          .select();
        if (updateError) throw updateError;
        return updateData;

      case 'delete':
        const { error: deleteError } = await (supabase as any)
          .from(table)
          .delete()
          .eq('id', data.id);
        if (deleteError) throw deleteError;
        return true;

      default:
        throw new Error(`Unknown operation type: ${type}`);
    }
  }

  // Sync all offline data
  async syncOfflineData(): Promise<void> {
    if (this.syncInProgress || !this.isOnline || !navigator.onLine) {
      return;
    }

    this.syncInProgress = true;
    logger.log('[OfflineData] Starting offline data sync');

    try {
      if (!this.db) await this.openDatabase();
      
      const queueItems = await this.getQueuedOperations();
      logger.log(`[OfflineData] Found ${queueItems.length} queued operations`);

      let successCount = 0;
      let failureCount = 0;

      for (const item of queueItems) {
        try {
          await this.executeSupabaseOperation(item.type, item.table, item.data);
          await this.removeFromQueue(item.id!);
          successCount++;
          logger.log(`[OfflineData] Synced ${item.type} operation for ${item.table}`);
        } catch (error) {
          console.error(`[OfflineData] Failed to sync operation:`, error);
          
          // Increment retry count
          item.retryCount++;
          
          // Remove from queue if too many retries
          if (item.retryCount >= 3) {
            logger.log(`[OfflineData] Removing failed operation after ${item.retryCount} retries`);
            await this.removeFromQueue(item.id!);
          } else {
            await this.updateQueueItem(item);
          }
          
          failureCount++;
        }
      }

      logger.log(`[OfflineData] Sync complete: ${successCount} success, ${failureCount} failures`);
      
      // Register background sync for remaining items
      if (failureCount > 0 && 'serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          if ('sync' in (registration as any)) {
            await (registration as any).sync.register('general-sync');
          }
        } catch (error) {
          logger.log('[OfflineData] Background sync registration failed:', error);
        }
      }
    } catch (error) {
      console.error('[OfflineData] Sync failed:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  async getQueuedOperations(): Promise<OfflineQueueItem[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['queue'], 'readonly');
      const store = transaction.objectStore('queue');
      const index = store.index('timestamp');
      const request = index.getAll();
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  private async removeFromQueue(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['queue'], 'readwrite');
      const store = transaction.objectStore('queue');
      const request = store.delete(id);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  private async updateQueueItem(item: OfflineQueueItem): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['queue'], 'readwrite');
      const store = transaction.objectStore('queue');
      const request = store.put(item);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  // Cache data for offline access
  async cacheData(key: string, data: any, ttl: number = 3600000): Promise<void> {
    if (!this.db) await this.openDatabase();
    
    const cacheItem = {
      key,
      data,
      timestamp: Date.now(),
      ttl
    };

    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.put(cacheItem);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  // Get cached data
  async getCachedData(key: string): Promise<any | null> {
    if (!this.db) await this.openDatabase();
    
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not available'));
        return;
      }

      const transaction = this.db.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.get(key);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const result = request.result;
        
        if (!result) {
          resolve(null);
          return;
        }

        // Check if cache is expired
        const now = Date.now();
        if (now - result.timestamp > result.ttl) {
          // Cache expired, remove it
          this.removeCachedData(key);
          resolve(null);
          return;
        }

        resolve(result.data);
      };
    });
  }

  private async removeCachedData(key: string): Promise<void> {
    if (!this.db) return;
    
    const transaction = this.db.transaction(['cache'], 'readwrite');
    const store = transaction.objectStore('cache');
    store.delete(key);
  }

  // Get offline status
  isOffline(): boolean {
    return !this.isOnline || !navigator.onLine;
  }

  // Get queue size
  async getQueueSize(): Promise<number> {
    try {
      await this.ensureInitialized();
      const items = await this.getQueuedOperations();
      return items.length;
    } catch (error) {
      logger.warn('[OfflineData] Queue size check failed, database not ready yet');
      return 0;
    }
  }
}

// Export singleton instance
export const offlineDataService = OfflineDataService.getInstance();