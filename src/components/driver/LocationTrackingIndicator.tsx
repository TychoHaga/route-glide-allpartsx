import { useEffect, useState } from 'react';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, Battery, Clock, Wifi, WifiOff } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';

export const LocationTrackingIndicator = () => {
  const { isTracking, lastLocation, error } = useLocationTracking();
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState<boolean>(false);

  useEffect(() => {
    // Battery API is only available in some browsers
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        setBatteryLevel(Math.round(battery.level * 100));
        setIsCharging(battery.charging);

        battery.addEventListener('levelchange', () => {
          setBatteryLevel(Math.round(battery.level * 100));
        });

        battery.addEventListener('chargingchange', () => {
          setIsCharging(battery.charging);
        });
      });
    }
  }, []);

  const getAccuracyColor = (accuracy?: number) => {
    if (!accuracy) return 'text-muted-foreground';
    if (accuracy < 20) return 'text-green-600 dark:text-green-400';
    if (accuracy < 50) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-orange-600 dark:text-orange-400';
  };

  const getBatteryColor = (level: number | null) => {
    if (level === null) return 'text-muted-foreground';
    if (level > 50) return 'text-green-600 dark:text-green-400';
    if (level > 20) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <Card className="p-4 mb-4 bg-card">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {isTracking ? (
            <Wifi className="h-5 w-5 text-green-600 dark:text-green-400 animate-pulse" />
          ) : (
            <WifiOff className="h-5 w-5 text-muted-foreground" />
          )}
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">
                {isTracking ? 'Locatie Tracking Actief' : 'Tracking Inactief'}
              </span>
            </div>
            {error && (
              <p className="text-xs text-destructive mt-1">{error}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          {lastLocation && (
            <>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(lastLocation.timestamp), {
                    addSuffix: true,
                    locale: nl
                  })}
                </span>
              </div>

              {lastLocation.accuracy && (
                <Badge 
                  variant="outline" 
                  className={`text-xs ${getAccuracyColor(lastLocation.accuracy)}`}
                >
                  ±{Math.round(lastLocation.accuracy)}m
                </Badge>
              )}
            </>
          )}

          {batteryLevel !== null && (
            <div className="flex items-center gap-1.5">
              <Battery className={`h-4 w-4 ${getBatteryColor(batteryLevel)}`} />
              <span className={`text-xs font-medium ${getBatteryColor(batteryLevel)}`}>
                {batteryLevel}%
              </span>
              {isCharging && (
                <span className="text-xs text-muted-foreground">⚡</span>
              )}
            </div>
          )}
        </div>
      </div>

      {lastLocation?.speed !== undefined && lastLocation.speed > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Snelheid: {Math.round(lastLocation.speed)} km/u</span>
            {lastLocation.heading !== undefined && (
              <span>• Richting: {Math.round(lastLocation.heading)}°</span>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};
