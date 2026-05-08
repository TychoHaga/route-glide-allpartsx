import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { useSharedDrivers } from '@/hooks/useSharedDrivers';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { Clock, Play, Square, Timer, User } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

const TimeTracker = () => {
  const { user } = useSimpleAuth();
  const { routes } = useSupabaseData();
  const { timeSettings, activeEntry, startTimeEntry, stopTimeEntry } = useTimeTracking();
  const { selectedDriverName, isSharedAccountMode } = useSharedDrivers();
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [notes, setNotes] = useState('');
  const [breakDuration, setBreakDuration] = useState(timeSettings?.lunch_break_duration_minutes || 30);
  const [elapsedTime, setElapsedTime] = useState('00:00:00');

  // Calculate elapsed time for active entry
  useEffect(() => {
    if (!activeEntry) return;

    const interval = setInterval(() => {
      const start = new Date(activeEntry.start_time);
      const now = new Date();
      const diff = now.getTime() - start.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setElapsedTime(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeEntry]);

  const handleStart = async () => {
    await startTimeEntry(selectedRouteId || undefined, notes || undefined, false, selectedDriverName || undefined);
    setNotes('');
  };

  const handleStop = async () => {
    await stopTimeEntry(breakDuration, notes || undefined);
    setNotes('');
  };

  if (!timeSettings?.time_tracking_enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="h-5 w-5" />
            <span>Tijdregistratie</span>
          </CardTitle>
          <CardDescription>
            Tijdregistratie is momenteel niet ingeschakeld voor je bedrijf.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Get display name for active entry
  const activeDriverName = activeEntry?.driver_name || selectedDriverName || user?.name;

  return (
    <div className="space-y-3 mobile-container">
      <Card>
        <CardHeader className="pb-2 px-4 pt-4">
          <CardTitle className="flex items-center space-x-2 text-base">
            <Clock className="h-5 w-5" />
            <span>Tijdregistratie</span>
            {activeEntry && (
              <Badge variant="secondary" className="ml-2 text-xs px-2 py-0.5">
                Actief
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            Betaalde tijd: {timeSettings.paid_time_start.slice(0, 5)} - {timeSettings.paid_time_end.slice(0, 5)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 px-4 pb-4">
          {/* Show current driver name if in shared account mode */}
          {isSharedAccountMode && (selectedDriverName || activeEntry?.driver_name) && (
            <div className="flex items-center gap-2 p-2 bg-primary/10 rounded-md border border-primary/20">
              <User className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                {activeDriverName}
              </span>
            </div>
          )}

          {activeEntry ? (
            // Active time tracking
            <div className="space-y-3">
              <div className="text-center py-2">
                <div className="text-3xl font-mono font-bold text-primary mb-1">
                  {elapsedTime}
                </div>
                <p className="text-xs text-muted-foreground">
                  Gestart om {format(new Date(activeEntry.start_time), 'HH:mm', { locale: nl })}
                </p>
                {activeEntry.route_id && (
                  <p className="text-xs text-muted-foreground">
                    Route: {routes?.find(r => r.id === activeEntry.route_id)?.name || 'Onbekend'}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="break_duration" className="text-sm font-medium">Pauze (min)</Label>
                <Input
                  id="break_duration"
                  type="number"
                  min="0"
                  max="120"
                  value={breakDuration}
                  onChange={(e) => setBreakDuration(parseInt(e.target.value) || 0)}
                  className="h-11 touch-target"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes" className="text-sm font-medium">Notities</Label>
                <Textarea
                  id="notes"
                  placeholder="Notities..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="text-sm touch-target"
                />
              </div>

              <Button
                onClick={handleStop}
                variant="destructive"
                className="w-full h-12 text-base font-semibold touch-target active:scale-95"
              >
                <Square className="h-5 w-5 mr-2" />
                Stop Uren Teller
              </Button>
            </div>
          ) : (
            // Start time tracking
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="route_select" className="text-sm font-medium">Route</Label>
                <select
                  id="route_select"
                  className="w-full p-2 border border-input rounded-md bg-background h-11 text-base touch-target"
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                >
                  <option value="">Geen route</option>
                  {routes?.map(route => (
                    <option key={route.id} value={route.id}>
                      {route.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="start_notes" className="text-sm font-medium">Notities</Label>
                <Textarea
                  id="start_notes"
                  placeholder="Notities..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="text-sm touch-target"
                />
              </div>

              <Button
                onClick={handleStart}
                variant="default"
                className="w-full h-12 text-base font-semibold touch-target active:scale-95"
              >
                <Play className="h-5 w-5 mr-2" />
                Start Werkdag
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Time Settings Info */}
      <Card>
        <CardHeader className="pb-2 px-4 pt-4">
          <CardTitle className="flex items-center space-x-2 text-base">
            <Timer className="h-5 w-5" />
            <span>Instellingen</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Betaalde tijd:</p>
              <p className="text-muted-foreground">
                {timeSettings.paid_time_start.slice(0, 5)} - {timeSettings.paid_time_end.slice(0, 5)}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Pauze:</p>
              <p className="text-muted-foreground">
                {timeSettings.lunch_break_duration_minutes} min
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Overuren:</p>
              <p className="text-muted-foreground">
                {timeSettings.overtime_multiplier}x
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Weekend:</p>
              <p className="text-muted-foreground">
                {timeSettings.weekend_multiplier}x
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TimeTracker;