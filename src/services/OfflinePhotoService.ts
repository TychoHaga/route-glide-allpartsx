import { supabase } from "@/integrations/supabase/client";

export interface OfflinePhoto {
  id?: number;
  taskId: string;
  fileName: string;
  blob: Blob;
  contentType: string;
  timestamp: number;
}

class OfflinePhotoService {
  private static instance: OfflinePhotoService;
  private db: IDBDatabase | null = null;

  static getInstance(): OfflinePhotoService {
    if (!OfflinePhotoService.instance) {
      OfflinePhotoService.instance = new OfflinePhotoService();
    }
    return OfflinePhotoService.instance;
  }

  private async getDb(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AllPartsOfflineDB', 3);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };
    });
  }

  async storePhotos(taskId: string, files: File[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['photos'], 'readwrite');
    const store = tx.objectStore('photos');

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const photo: OfflinePhoto = {
        taskId,
        fileName: `${taskId}/${Date.now()}-${i}.jpg`,
        blob: file,
        contentType: file.type || 'image/jpeg',
        timestamp: Date.now(),
      };
      store.add(photo);
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async storeSignature(taskId: string, signature: Blob): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['photos'], 'readwrite');
    const store = tx.objectStore('photos');

    const photo: OfflinePhoto = {
      taskId,
      fileName: `${taskId}/signature-${Date.now()}.png`,
      blob: signature,
      contentType: 'image/png',
      timestamp: Date.now(),
    };
    store.add(photo);

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async getPhotos(taskId: string): Promise<OfflinePhoto[]> {
    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['photos'], 'readonly');
      const store = tx.objectStore('photos');
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const all = request.result as OfflinePhoto[];
        resolve(all.filter(p => p.taskId === taskId));
      };
    });
  }

  async clearPhotos(taskId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(['photos'], 'readwrite');
    const store = tx.objectStore('photos');
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const all = request.result as (OfflinePhoto & { id: number })[];
        for (const photo of all) {
          if (photo.taskId === taskId && photo.id) {
            store.delete(photo.id);
          }
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }

  async uploadPhotosForTask(taskId: string): Promise<string[]> {
    const photos = await this.getPhotos(taskId);
    if (photos.length === 0) return [];

    const urls: string[] = [];
    for (const photo of photos) {
      if (photo.fileName.includes('signature')) continue; // handled separately
      try {
        const { data, error } = await supabase.storage
          .from('task-photos')
          .upload(photo.fileName, photo.blob, {
            cacheControl: '3600',
            upsert: false,
            contentType: photo.contentType,
          });
        if (!error && data) {
          // Store the storage path (bucket is private — signed URLs are generated on read).
          urls.push(data.path);
        }
      } catch (err) {
        console.error('[OfflinePhotos] Upload failed for', photo.fileName, err);
      }
    }

    // Upload signature if exists
    const signature = photos.find(p => p.fileName.includes('signature'));
    let signatureUrl: string | null = null;
    if (signature) {
      try {
        const { data, error } = await supabase.storage
          .from('task-photos')
          .upload(signature.fileName, signature.blob, {
            cacheControl: '3600',
            upsert: false,
            contentType: signature.contentType,
          });
        if (!error && data) {
          signatureUrl = data.path;
        }
      } catch (err) {
        console.error('[OfflinePhotos] Signature upload failed', err);
      }
    }

    // Update task with photo URLs
    if (urls.length > 0 || signatureUrl) {
      const updateData: any = {};
      if (urls.length > 0) {
        updateData.photo_url = urls[0];
        updateData.photo_urls = urls;
      }
      if (signatureUrl) {
        updateData.signature_url = signatureUrl;
      }
      await supabase.from('tasks').update(updateData).eq('id', taskId);
    }

    await this.clearPhotos(taskId);
    return urls;
  }

  async getPendingCount(): Promise<number> {
    try {
      const db = await this.getDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['photos'], 'readonly');
        const store = tx.objectStore('photos');
        const request = store.count();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
    } catch {
      return 0;
    }
  }

  async getAllPendingTaskIds(): Promise<string[]> {
    try {
      const db = await this.getDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['photos'], 'readonly');
        const store = tx.objectStore('photos');
        const request = store.getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result as OfflinePhoto[];
          const ids = [...new Set(all.map(p => p.taskId))];
          resolve(ids);
        };
      });
    } catch {
      return [];
    }
  }
}

export const offlinePhotoService = OfflinePhotoService.getInstance();
