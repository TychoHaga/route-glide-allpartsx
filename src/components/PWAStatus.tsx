import React, { useState, useEffect } from 'react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Wifi, WifiOff, Download, Smartphone, Camera, MapPin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { offlineDataService } from '@/services/OfflineDataService';
import { cameraService } from '@/services/CameraService';
import { logger } from '@/utils/logger';

interface PWAStatusProps {
  className?: string;
}

export const PWAStatus: React.FC<PWAStatusProps> = ({ className = "" }) => {
  const { toast } = useToast();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queueSize, setQueueSize] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [hasLocation, setHasLocation] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    // Check PWA installation status
    setIsInstalled(window.matchMedia('(display-mode: standalone)').matches);

    // Check camera availability
    cameraService.isCameraAvailable().then(setHasCamera);

    // Check location availability
    setHasLocation('geolocation' in navigator);

    // Listen for install prompt
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    // Listen for online/offline events
    const handleOnline = () => {
      setIsOnline(true);
      offlineDataService.syncOfflineData();
      toast({
        title: "Online",
        description: "Verbinding hersteld - data wordt gesynchroniseerd",
        duration: 3000
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast({
        title: "Offline",
        description: "Geen internetverbinding - data wordt lokaal opgeslagen",
        duration: 3000
      });
    };

    // Update queue size periodically
    const updateQueueSize = async () => {
      try {
        const size = await offlineDataService.getQueueSize();
        setQueueSize(size);
      } catch (error) {
        logger.log('Could not get queue size:', error);
      }
    };

    // Listen for SW updates
    const handleSwUpdate = (event: any) => {
      logger.log('[PWAStatus] SW update available');
      setUpdateAvailable(true);
      setSwRegistration(event.detail);
      toast({
        title: "Update Beschikbaar",
        description: "Er is een nieuwe versie van de app beschikbaar",
        duration: 10000
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('swUpdateAvailable', handleSwUpdate);

    // Update queue size every 10 seconds
    const interval = setInterval(updateQueueSize, 10000);
    updateQueueSize(); // Initial check

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('swUpdateAvailable', handleSwUpdate);
      clearInterval(interval);
    };
  }, [toast]);

  const handleInstallPWA = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      
      if (outcome === 'accepted') {
        toast({
          title: "App Geïnstalleerd",
          description: "AllParts Route is nu geïnstalleerd op je apparaat",
          duration: 5000
        });
        setIsInstalled(true);
      }
      
      setInstallPrompt(null);
    }
  };

  const syncNow = async () => {
    try {
      await offlineDataService.syncOfflineData();
      toast({
        title: "Synchronisatie voltooid",
        description: "Alle offline data is gesynchroniseerd",
        duration: 3000
      });
    } catch (error) {
      toast({
        title: "Synchronisatie mislukt",
        description: "Controleer je internetverbinding",
        variant: "destructive",
        duration: 3000
      });
    }
  };

  const updateApp = () => {
    if (swRegistration && swRegistration.waiting) {
      // Stuur bericht naar de wachtende SW om zichzelf te activeren
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      // De page wordt automatisch herladen via de controllerchange event in index.html
    }
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardContent className="p-4 space-y-4">
        {/* Connection Status */}
        <div className="flex items-center gap-2">
          {isOnline ? (
            <Badge variant="default" className="gap-1">
              <Wifi className="h-3 w-3" />
              Online
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1">
              <WifiOff className="h-3 w-3" />
              Offline
            </Badge>
          )}
          
          {queueSize > 0 && (
            <Badge variant="outline" className="gap-1">
              {queueSize} items in wachtrij
            </Badge>
          )}
        </div>

        {/* PWA Features Status */}
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="flex items-center gap-1">
            <Smartphone className={`h-4 w-4 ${isInstalled ? 'text-green-500' : 'text-muted-foreground'}`} />
            <span className={isInstalled ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}>
              {isInstalled ? 'Geïnstalleerd' : 'Niet geïnstalleerd'}
            </span>
          </div>
          
          <div className="flex items-center gap-1">
            <Camera className={`h-4 w-4 ${hasCamera ? 'text-green-500' : 'text-muted-foreground'}`} />
            <span className={hasCamera ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}>
              {hasCamera ? 'Camera OK' : 'Geen camera'}
            </span>
          </div>
          
          <div className="flex items-center gap-1">
            <MapPin className={`h-4 w-4 ${hasLocation ? 'text-green-500' : 'text-muted-foreground'}`} />
            <span className={hasLocation ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}>
              {hasLocation ? 'Locatie OK' : 'Geen locatie'}
            </span>
          </div>
        </div>

        {/* Update Available Alert */}
        {updateAvailable && (
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Nieuwe versie beschikbaar</span>
              </div>
              <Button 
                size="sm" 
                onClick={updateApp}
                className="shrink-0"
              >
                Update Nu
              </Button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          {installPrompt && !isInstalled && (
            <Button 
              size="sm" 
              onClick={handleInstallPWA}
              className="flex items-center gap-1"
            >
              <Download className="h-3 w-3" />
              Installeer App
            </Button>
          )}
          
          {queueSize > 0 && isOnline && (
            <Button 
              size="sm" 
              variant="outline"
              onClick={syncNow}
            >
              Synchroniseer Nu
            </Button>
          )}
        </div>

        {/* Offline Info */}
        {!isOnline && (
          <div className="text-xs text-muted-foreground">
            Je werkt offline. Data wordt automatisch gesynchroniseerd zodra je weer online bent.
          </div>
        )}
      </CardContent>
    </Card>
  );
};