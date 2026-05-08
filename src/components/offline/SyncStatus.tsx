import { Cloud, CloudOff, RefreshCw, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { useRealtimeStatus } from '@/hooks/useRealtimeStatus';

export const SyncStatus = () => {
  const { isOnline, queueSize, syncing, syncNow } = useOfflineSync();
  const { triggerHapticFeedback } = useMobileFeatures();
  const realtimeStatus = useRealtimeStatus();

  const handleSync = async () => {
    await triggerHapticFeedback();
    await syncNow();
  };

  // Toon altijd realtime-status zodat chauffeur ziet of live-sync werkt.
  const showRealtimeBadge = isOnline && realtimeStatus !== 'live';

  if (isOnline && queueSize === 0 && realtimeStatus === 'live') {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {!isOnline && (
        <Badge variant="outline" className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800">
          <CloudOff className="w-3 h-3 mr-1" />
          Offline
        </Badge>
      )}

      {showRealtimeBadge && (
        <Badge variant="outline" className="bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800">
          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
          {realtimeStatus === 'reconnecting' ? 'Verbinding herstellen' : 'Verbinden…'}
        </Badge>
      )}

      {queueSize > 0 && (
        <>
          <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800">
            {queueSize} pending
          </Badge>

          {isOnline && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSync}
              disabled={syncing}
              className="h-6 px-2"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
            </Button>
          )}
        </>
      )}
    </div>
  );
};
