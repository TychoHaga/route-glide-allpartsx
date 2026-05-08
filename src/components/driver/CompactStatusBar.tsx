import { useEffect, useState, useCallback } from 'react';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { Badge } from '@/components/ui/badge';
import { Wifi, WifiOff, Battery, Zap, Clock } from 'lucide-react';

export const CompactStatusBar = () => {
  const { isTracking, lastLocation } = useLocationTracking();
  const { timeSettings, activeEntry } = useTimeTracking();
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(() =>
    new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    if (!('getBattery' in navigator)) return;

    let battery: any = null;
    const handler = () => {
      if (battery) setBatteryLevel(Math.round(battery.level * 100));
    };

    (navigator as any).getBattery().then((b: any) => {
      battery = b;
      setBatteryLevel(Math.round(b.level * 100));
      b.addEventListener('levelchange', handler);
    });

    return () => {
      if (battery) battery.removeEventListener('levelchange', handler);
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(
        new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
      );
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const isAutoActive = timeSettings?.auto_tracking_enabled && activeEntry?.auto_started;
  const showBattery = batteryLevel !== null && batteryLevel < 30;
  const showAutoTime = timeSettings?.auto_tracking_enabled;

  if (!isTracking && !showBattery && !showAutoTime) {
    return null;
  }

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-hide py-2 px-4">
      <Badge 
        variant={isTracking ? "default" : "secondary"} 
        className="h-8 px-3 flex-shrink-0 flex items-center gap-1.5"
      >
        {isTracking ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        <span className="text-xs">Tracking</span>
      </Badge>

      {showBattery && (
        <Badge variant="outline" className="h-8 px-3 flex-shrink-0 flex items-center gap-1.5">
          <Battery className="h-3 w-3 text-orange-500" />
          <span className="text-xs">{batteryLevel}%</span>
        </Badge>
      )}

      {showAutoTime && (
        <Badge 
          variant={isAutoActive ? "default" : "secondary"} 
          className="h-8 px-3 flex-shrink-0 flex items-center gap-1.5"
        >
          <Zap className="h-3 w-3" />
          <span className="text-xs">Auto tijd</span>
        </Badge>
      )}

      {isTracking && lastLocation?.accuracy && lastLocation.accuracy < 50 && (
        <Badge variant="outline" className="h-8 px-3 flex-shrink-0 flex items-center gap-1.5">
          <span className="text-xs text-green-600 dark:text-green-400">
            ±{Math.round(lastLocation.accuracy)}m
          </span>
        </Badge>
      )}

      <Badge variant="outline" className="h-8 px-3 flex-shrink-0 flex items-center gap-1.5">
        <Clock className="h-3 w-3" />
        <span className="text-xs">{currentTime}</span>
      </Badge>
    </div>
  );
};
