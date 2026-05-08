import { useState, useEffect, useCallback } from 'react';
import { offlineDataService } from '@/services/OfflineDataService';

export const useOfflineSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queueSize, setQueueSize] = useState(0);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [offlineTooLong, setOfflineTooLong] = useState(false);
  const [offlineTimer, setOfflineTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setOfflineTooLong(false);
      if (offlineTimer) {
        clearTimeout(offlineTimer);
        setOfflineTimer(null);
      }
      syncNow();
    };

    const handleOffline = () => {
      setIsOnline(false);
      // Start 5 minute timer
      const timer = setTimeout(() => {
        setOfflineTooLong(true);
      }, 5 * 60 * 1000); // 5 minutes
      setOfflineTimer(timer);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial queue size check
    updateQueueSize();

    // Check initial state - if already offline, start timer
    if (!navigator.onLine) {
      const timer = setTimeout(() => {
        setOfflineTooLong(true);
      }, 5 * 60 * 1000);
      setOfflineTimer(timer);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (offlineTimer) {
        clearTimeout(offlineTimer);
      }
    };
  }, []);

  const updateQueueSize = useCallback(async () => {
    try {
      const size = await offlineDataService.getQueueSize();
      setQueueSize(size);
    } catch (error) {
      // Silently fail during initialization, will retry on next check
      setQueueSize(0);
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!isOnline || syncing) return;

    setSyncing(true);
    try {
      await offlineDataService.syncOfflineData();
      setLastSync(new Date());
      await updateQueueSize();
    } catch (error) {
      console.error('Error syncing data:', error);
    } finally {
      setSyncing(false);
    }
  }, [isOnline, syncing, updateQueueSize]);

  const getQueuedOperations = useCallback(async () => {
    try {
      return await offlineDataService.getQueuedOperations();
    } catch (error) {
      console.error('Error getting queued operations:', error);
      return [];
    }
  }, []);

  return {
    isOnline,
    queueSize,
    lastSync,
    syncing,
    offlineTooLong,
    syncNow,
    getQueuedOperations,
    updateQueueSize
  };
};