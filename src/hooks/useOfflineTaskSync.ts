import { useState, useEffect, useCallback } from 'react';
import { offlineDataService } from '@/services/OfflineDataService';
import { offlinePhotoService } from '@/services/OfflinePhotoService';
import { queryClient } from '@/hooks/queries/queryClient';
import { toast } from 'sonner';

export const useOfflineTaskSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingTasks, setPendingTasks] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncAll();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    refreshCount();
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshCount = useCallback(async () => {
    try {
      const [queueSize, photoTaskIds] = await Promise.all([
        offlineDataService.getQueueSize(),
        offlinePhotoService.getAllPendingTaskIds(),
      ]);
      setPendingTasks(queueSize + photoTaskIds.length);
    } catch {
      setPendingTasks(0);
    }
  }, []);

  const syncAll = useCallback(async () => {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);

    try {
      // 1. Sync queued DB operations
      await offlineDataService.syncOfflineData();

      // 2. Upload pending photos
      const taskIds = await offlinePhotoService.getAllPendingTaskIds();
      for (const taskId of taskIds) {
        try {
          await offlinePhotoService.uploadPhotosForTask(taskId);
        } catch (err) {
          console.error('[OfflineSync] Photo upload failed for task', taskId, err);
        }
      }

      // 3. Refresh data
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      await refreshCount();

      if (taskIds.length > 0) {
        toast.success(`${taskIds.length} offline ${taskIds.length === 1 ? 'taak' : 'taken'} gesynchroniseerd`);
      }
    } catch (err) {
      console.error('[OfflineSync] Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  }, [syncing, refreshCount]);

  return {
    isOnline,
    pendingTasks,
    syncing,
    syncAll,
    refreshCount,
  };
};
