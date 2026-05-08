import React, { useEffect, useState } from 'react';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { Button } from '@/components/ui/button';
import { Clock, StopCircle } from 'lucide-react';
import { logger } from '@/utils/logger';

export const ActiveTimeTracker: React.FC = () => {
  const { activeEntry, stopTimeEntry, timeSettings } = useTimeTracking();
  const [elapsedTime, setElapsedTime] = useState('00:00:00');

  useEffect(() => {
    if (!activeEntry) return;

    const interval = setInterval(() => {
      const start = new Date(activeEntry.start_time);
      const now = new Date();
      const diff = now.getTime() - start.getTime();
      
      const hours = Math.floor(diff / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      
      setElapsedTime(
        `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [activeEntry]);

  const handleStop = async () => {
    try {
      await stopTimeEntry(timeSettings?.lunch_break_duration_minutes || 0);
      logger.log('Time tracking stopped');
    } catch (error) {
      console.error('Error stopping time:', error);
    }
  };

  if (!activeEntry) return null;

  return (
    <div className="fixed bottom-20 left-0 right-0 bg-card border-t border-border shadow-lg p-3 z-40">
      <div className="max-w-screen-xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <Clock className="h-5 w-5 text-primary animate-pulse" />
          <div>
            <div className="text-sm font-semibold text-foreground">{elapsedTime}</div>
            <div className="text-xs text-muted-foreground">Tijd loopt</div>
          </div>
        </div>
        <Button 
          onClick={handleStop}
          variant="destructive"
          size="sm"
          className="flex items-center gap-2"
        >
          <StopCircle className="h-4 w-4" />
          Stop
        </Button>
      </div>
    </div>
  );
};