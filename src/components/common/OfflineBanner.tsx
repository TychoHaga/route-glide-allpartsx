import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

export const OfflineBanner: React.FC = () => {
  const { isOnline, queueSize, offlineTooLong } = useOfflineSync();
  const { user } = useSimpleAuth();
  const role = user?.role;

  // For drivers: only show banner after 5 minutes offline
  if (role === 'driver' && !offlineTooLong) return null;
  
  // For other roles: show immediately when offline or syncing
  if (isOnline && queueSize === 0) return null;

  return (
    <div className="fixed top-0 left-0 right-0 bg-amber-500 text-white px-4 py-2 text-center z-50 shadow-md animate-in slide-in-from-top">
      <div className="flex items-center justify-center gap-2 text-sm font-medium">
        {!isOnline && role === 'driver' && offlineTooLong && (
          <>
            <WifiOff className="h-4 w-4" />
            <span>Geen internet verbinding</span>
          </>
        )}
        {!isOnline && role !== 'driver' && (
          <>
            <WifiOff className="h-4 w-4" />
            <span>Offline modus</span>
          </>
        )}
        {queueSize > 0 && (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>{queueSize} wijzigingen wachten op synchronisatie</span>
          </>
        )}
      </div>
    </div>
  );
};
