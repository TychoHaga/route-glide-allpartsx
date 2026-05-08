import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Bell, BellOff, Settings } from 'lucide-react';
import { useNotificationContext } from './NotificationProvider';

export const NotificationSettings: React.FC = () => {
  const {
    preferences,
    isSubscribed,
    isLoading,
    savePreferences,
    subscribeToPushNotifications,
    unsubscribeFromPushNotifications,
  } = useNotificationContext();

  const handlePreferenceChange = (key: keyof typeof preferences, value: boolean) => {
    savePreferences({
      ...preferences,
      [key]: value,
    });
  };

  const handlePushToggle = () => {
    if (isSubscribed) {
      unsubscribeFromPushNotifications();
    } else {
      subscribeToPushNotifications();
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Notificatie Instellingen
          </CardTitle>
          <CardDescription>Laden...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Notificatie Instellingen
          </CardTitle>
          <CardDescription>
            Beheer uw notificatie voorkeuren en push notificatie instellingen
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Push Notifications Toggle */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              {isSubscribed ? (
                <Bell className="h-5 w-5 text-primary" />
              ) : (
                <BellOff className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <h3 className="font-medium">Browser Notificaties</h3>
                <p className="text-sm text-muted-foreground">
                  Ontvang push notificaties in uw browser
                </p>
              </div>
            </div>
            <Button
              onClick={handlePushToggle}
              variant={isSubscribed ? "destructive" : "default"}
              size="sm"
            >
              {isSubscribed ? "Uitschakelen" : "Inschakelen"}
            </Button>
          </div>

          {/* Notification Preferences */}
          <div className="space-y-4">
            <h3 className="font-medium">Notificatie Types</h3>
            
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="font-medium block text-left">Taak Voltooiing</label>
                  <p className="text-sm text-muted-foreground text-left">
                    Notificaties wanneer taken worden voltooid
                  </p>
                </div>
                <Switch
                  checked={preferences.task_completion}
                  onCheckedChange={(checked) => handlePreferenceChange('task_completion', checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="font-medium block text-left">Route Wijzigingen</label>
                  <p className="text-sm text-muted-foreground text-left">
                    Notificaties bij route aanpassingen en optimalisaties
                  </p>
                </div>
                <Switch
                  checked={preferences.route_changes}
                  onCheckedChange={(checked) => handlePreferenceChange('route_changes', checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="font-medium block text-left">Systeem Meldingen</label>
                  <p className="text-sm text-muted-foreground text-left">
                    Belangrijke systeem updates en waarschuwingen
                  </p>
                </div>
                <Switch
                  checked={preferences.system_alerts}
                  onCheckedChange={(checked) => handlePreferenceChange('system_alerts', checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="font-medium block text-left">Prestatie Rapporten</label>
                  <p className="text-sm text-muted-foreground text-left">
                    Wekelijkse prestatie overzichten en analyses
                  </p>
                </div>
                <Switch
                  checked={preferences.performance_reports}
                  onCheckedChange={(checked) => handlePreferenceChange('performance_reports', checked)}
                />
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <label className="font-medium block text-left">Dagelijkse Samenvatting</label>
                  <p className="text-sm text-muted-foreground text-left">
                    Dagelijkse overzichten van taken en routes
                  </p>
                </div>
                <Switch
                  checked={preferences.daily_summary}
                  onCheckedChange={(checked) => handlePreferenceChange('daily_summary', checked)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};