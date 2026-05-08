import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { RefreshCw } from 'lucide-react';

export const UpdateNotificationDialog = () => {
  const [showUpdateDialog, setShowUpdateDialog] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setShowUpdateDialog(true);
    };

    window.addEventListener('swUpdateAvailable', handleUpdateAvailable);

    return () => {
      window.removeEventListener('swUpdateAvailable', handleUpdateAvailable);
    };
  }, []);

  const handleUpdate = async () => {
    setIsUpdating(true);
    
    // Send message to service worker to skip waiting
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
    }
    
    // The page will reload automatically via the controllerchange event in index.html
  };

  const handleLater = () => {
    setShowUpdateDialog(false);
  };

  return (
    <AlertDialog open={showUpdateDialog} onOpenChange={setShowUpdateDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <RefreshCw className={`h-6 w-6 text-primary ${isUpdating ? 'animate-spin' : ''}`} />
            <AlertDialogTitle>Nieuwe Versie Beschikbaar</AlertDialogTitle>
          </div>
          <AlertDialogDescription>
            Er is een nieuwe versie van de app beschikbaar. Werk de app bij om van de laatste functies en verbeteringen te profiteren.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={handleLater} disabled={isUpdating}>
            Later
          </AlertDialogCancel>
          <AlertDialogAction onClick={handleUpdate} disabled={isUpdating}>
            {isUpdating ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Bijwerken...
              </>
            ) : (
              'Bijwerken Nu'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
