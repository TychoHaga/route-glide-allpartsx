import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { Save, Clock, Settings } from 'lucide-react';

export const AutoTimeTrackingSettings = () => {
  const { toast } = useToast();
  const { timeSettings, updateTimeSettings, loadTimeSettings } = useTimeTracking();
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState({
    auto_tracking_enabled: false,
    auto_start_time: '08:00',
    auto_stop_time: '17:00',
    idle_timeout_minutes: 15
  });

  useEffect(() => {
    if (timeSettings) {
      setSettings({
        auto_tracking_enabled: timeSettings.auto_tracking_enabled || false,
        auto_start_time: timeSettings.auto_start_time?.slice(0, 5) || '08:00',
        auto_stop_time: timeSettings.auto_stop_time?.slice(0, 5) || '17:00',
        idle_timeout_minutes: timeSettings.idle_timeout_minutes || 15
      });
    }
  }, [timeSettings]);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await updateTimeSettings({
        auto_tracking_enabled: settings.auto_tracking_enabled,
        auto_start_time: settings.auto_start_time + ':00',
        auto_stop_time: settings.auto_stop_time + ':00',
        idle_timeout_minutes: settings.idle_timeout_minutes
      });
      
      toast({
        title: 'Settings saved',
        description: 'Automatic time tracking settings have been updated'
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save settings',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Automatic Time Tracking Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label htmlFor="auto-tracking">Enable Automatic Time Tracking</Label>
            <p className="text-sm text-muted-foreground">
              Automatically start and stop time tracking for drivers
            </p>
          </div>
          <Switch
            id="auto-tracking"
            checked={settings.auto_tracking_enabled}
            onCheckedChange={(checked) => 
              setSettings(prev => ({ ...prev, auto_tracking_enabled: checked }))
            }
          />
        </div>

        {settings.auto_tracking_enabled && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start-time">
                  <Clock className="h-4 w-4 inline mr-1" />
                  Start Time
                </Label>
                <Input
                  id="start-time"
                  type="time"
                  value={settings.auto_start_time}
                  onChange={(e) => 
                    setSettings(prev => ({ ...prev, auto_start_time: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Time to automatically start tracking
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stop-time">
                  <Clock className="h-4 w-4 inline mr-1" />
                  Stop Time
                </Label>
                <Input
                  id="stop-time"
                  type="time"
                  value={settings.auto_stop_time}
                  onChange={(e) => 
                    setSettings(prev => ({ ...prev, auto_stop_time: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Latest time to track (after this time no new tracking)
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="idle-timeout">Idle Timeout (minutes)</Label>
              <Input
                id="idle-timeout"
                type="number"
                min="5"
                max="60"
                value={settings.idle_timeout_minutes}
                onChange={(e) => 
                  setSettings(prev => ({ 
                    ...prev, 
                    idle_timeout_minutes: parseInt(e.target.value) || 15 
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Stop tracking if driver is idle for this many minutes
              </p>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg space-y-2">
              <h4 className="font-medium text-blue-900 dark:text-blue-100">How it works:</h4>
              <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                <li>• Time tracking starts automatically when drivers become active after start time</li>
                <li>• Tracking stops automatically if drivers are idle or after stop time</li>
                <li>• Drivers receive notifications when tracking starts/stops</li>
                <li>• Manual time entries can still be created by drivers</li>
              </ul>
            </div>
          </>
        )}

        <Button 
          onClick={handleSave} 
          disabled={isLoading}
          className="w-full"
        >
          <Save className="h-4 w-4 mr-2" />
          {isLoading ? 'Saving...' : 'Save Settings'}
        </Button>
      </CardContent>
    </Card>
  );
};