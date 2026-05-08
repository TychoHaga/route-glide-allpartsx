import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Zap, Circle } from 'lucide-react';
import { useTimeTracking } from '@/hooks/useTimeTracking';

export const AutoTimeTrackingIndicator = () => {
  const { timeSettings, activeEntry } = useTimeTracking();

  if (!timeSettings?.auto_tracking_enabled) {
    return null;
  }

  const isAutoActive = activeEntry?.auto_started;
  const currentTime = new Date().toLocaleTimeString('nl-NL', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  return (
    <Card className="border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
                Automatische Tijdregistratie
              </span>
            </div>
            
            <Badge 
              variant={isAutoActive ? "default" : "secondary"}
              className="flex items-center gap-1"
            >
              <Circle 
                className={`h-2 w-2 fill-current ${
                  isAutoActive ? 'text-green-500' : 'text-gray-400'
                }`} 
              />
              {isAutoActive ? 'Actief' : 'Inactief'}
            </Badge>
          </div>
          
          <div className="text-sm text-blue-700 dark:text-blue-300">
            <Clock className="h-4 w-4 inline mr-1" />
            {currentTime}
          </div>
        </div>

        {timeSettings && (
          <div className="mt-3 text-xs text-blue-600 dark:text-blue-400 space-y-1">
            <div>
              Start: {timeSettings.auto_start_time?.slice(0, 5)} | 
              Stop: {timeSettings.auto_stop_time?.slice(0, 5)}
            </div>
            {isAutoActive && activeEntry && (
              <div className="text-green-700 dark:text-green-400">
                ✓ Gestart om {new Date(activeEntry.start_time).toLocaleTimeString('nl-NL', { 
                  hour: '2-digit', 
                  minute: '2-digit' 
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};