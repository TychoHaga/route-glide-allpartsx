import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { Clock, Settings, DollarSign } from 'lucide-react';

interface TimeTrackingSettingsProps {
  companyId?: string;
}

const TimeTrackingSettings: React.FC<TimeTrackingSettingsProps> = ({ companyId }) => {
  const { user } = useSimpleAuth();
  const { timeSettings, updateTimeSettings, loading } = useTimeTracking(companyId);
  const [formData, setFormData] = useState({
    time_tracking_enabled: false,
    paid_time_start: '08:00',
    paid_time_end: '17:00',
    lunch_break_duration_minutes: 30,
    overtime_multiplier: 1.5,
    weekend_multiplier: 2.0
  });

  useEffect(() => {
    if (timeSettings) {
      setFormData({
        time_tracking_enabled: timeSettings.time_tracking_enabled,
        paid_time_start: timeSettings.paid_time_start.slice(0, 5), // Remove seconds
        paid_time_end: timeSettings.paid_time_end.slice(0, 5),
        lunch_break_duration_minutes: timeSettings.lunch_break_duration_minutes,
        overtime_multiplier: timeSettings.overtime_multiplier,
        weekend_multiplier: timeSettings.weekend_multiplier
      });
    }
  }, [timeSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await updateTimeSettings({
      ...formData,
      paid_time_start: formData.paid_time_start + ':00',
      paid_time_end: formData.paid_time_end + ':00'
    });
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (!user || !['admin', 'super_admin'].includes(user.role)) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Je hebt geen toegang tot deze functie.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-2">
        <Settings className="h-5 w-5" />
        <h2 className="text-2xl font-bold">Tijdregistratie Instellingen</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="h-5 w-5" />
            <span>Tijdregistratie Configuratie</span>
          </CardTitle>
          <CardDescription>
            Configureer tijdregistratie instellingen voor je bedrijf. Dit is optioneel en kan op elk moment worden aangepast.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Enable/Disable Time Tracking */}
            <div className="flex items-center space-x-2">
              <Switch
                id="time_tracking_enabled"
                checked={formData.time_tracking_enabled}
                onCheckedChange={(checked) => handleInputChange('time_tracking_enabled', checked)}
              />
              <Label htmlFor="time_tracking_enabled" className="text-sm font-medium">
                Tijdregistratie inschakelen voor dit bedrijf
              </Label>
            </div>

            {formData.time_tracking_enabled && (
              <>
                <Separator />
                
                {/* Working Hours */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="paid_time_start">Betaalde tijd start</Label>
                    <Input
                      id="paid_time_start"
                      type="time"
                      value={formData.paid_time_start}
                      onChange={(e) => handleInputChange('paid_time_start', e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-muted-foreground">
                      Tijd vanaf wanneer er betaald wordt
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="paid_time_end">Betaalde tijd eind</Label>
                    <Input
                      id="paid_time_end"
                      type="time"
                      value={formData.paid_time_end}
                      onChange={(e) => handleInputChange('paid_time_end', e.target.value)}
                      className="h-11"
                    />
                    <p className="text-xs text-muted-foreground">
                      Tijd tot wanneer er betaald wordt
                    </p>
                  </div>
                </div>

                {/* Break Duration */}
                <div className="space-y-2">
                  <Label htmlFor="lunch_break_duration_minutes">Standaard pauze duur (minuten)</Label>
                  <Input
                    id="lunch_break_duration_minutes"
                    type="number"
                    min="0"
                    max="120"
                    value={formData.lunch_break_duration_minutes}
                    onChange={(e) => handleInputChange('lunch_break_duration_minutes', parseInt(e.target.value) || 0)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Standaard pauze tijd die wordt afgetrokken van de werkuren
                  </p>
                </div>

                <Separator />

                {/* Payment Multipliers */}
                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <DollarSign className="h-4 w-4" />
                    <h4 className="font-medium">Betalingsvergoeding</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="overtime_multiplier">Overuren vermenigvuldiger</Label>
                      <Input
                        id="overtime_multiplier"
                        type="number"
                        min="1"
                        max="5"
                        step="0.1"
                        value={formData.overtime_multiplier}
                        onChange={(e) => handleInputChange('overtime_multiplier', parseFloat(e.target.value) || 1.5)}
                        className="h-11"
                      />
                      <p className="text-xs text-muted-foreground">
                        Vermenigvuldiger voor overuren (bijv. 1.5 = 150% van normaal tarief)
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="weekend_multiplier">Weekend vermenigvuldiger</Label>
                      <Input
                        id="weekend_multiplier"
                        type="number"
                        min="1"
                        max="5"
                        step="0.1"
                        value={formData.weekend_multiplier}
                        onChange={(e) => handleInputChange('weekend_multiplier', parseFloat(e.target.value) || 2.0)}
                        className="h-11"
                      />
                      <p className="text-xs text-muted-foreground">
                        Vermenigvuldiger voor weekendwerk (bijv. 2.0 = 200% van normaal tarief)
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? 'Opslaan...' : 'Instellingen Opslaan'}
                </Button>
              </>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Automatic Time Tracking Settings */}
      {formData.time_tracking_enabled && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Clock className="h-5 w-5" />
              <span>Automatische Tijdregistratie</span>
            </CardTitle>
            <CardDescription>
              Configureer automatische start en stop van tijdregistratie voor chauffeurs
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AutoTimeTrackingForm companyId={companyId} />
          </CardContent>
        </Card>
      )}
    </div>
  );
};

interface AutoTimeTrackingFormProps {
  companyId?: string;
}

const AutoTimeTrackingForm: React.FC<AutoTimeTrackingFormProps> = ({ companyId }) => {
  const { timeSettings, updateTimeSettings, loading } = useTimeTracking(companyId);
  const [autoSettings, setAutoSettings] = useState({
    auto_tracking_enabled: false,
    auto_start_time: '08:00',
    auto_stop_time: '17:00',
    idle_timeout_minutes: 15
  });

  useEffect(() => {
    if (timeSettings) {
      setAutoSettings({
        auto_tracking_enabled: timeSettings.auto_tracking_enabled || false,
        auto_start_time: timeSettings.auto_start_time?.slice(0, 5) || '08:00',
        auto_stop_time: timeSettings.auto_stop_time?.slice(0, 5) || '17:00',
        idle_timeout_minutes: timeSettings.idle_timeout_minutes || 15
      });
    }
  }, [timeSettings]);

  const handleAutoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await updateTimeSettings({
      auto_tracking_enabled: autoSettings.auto_tracking_enabled,
      auto_start_time: autoSettings.auto_start_time + ':00',
      auto_stop_time: autoSettings.auto_stop_time + ':00',
      idle_timeout_minutes: autoSettings.idle_timeout_minutes
    });
  };

  const handleAutoInputChange = (field: string, value: any) => {
    setAutoSettings(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <form onSubmit={handleAutoSubmit} className="space-y-6">
      <div className="flex items-center space-x-2">
        <Switch
          id="auto_tracking_enabled"
          checked={autoSettings.auto_tracking_enabled}
          onCheckedChange={(checked) => handleAutoInputChange('auto_tracking_enabled', checked)}
        />
        <Label htmlFor="auto_tracking_enabled" className="text-sm font-medium">
          Automatische tijdregistratie inschakelen
        </Label>
      </div>

      {autoSettings.auto_tracking_enabled && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="auto_start_time">
                <Clock className="h-4 w-4 inline mr-1" />
                Start Tijd
              </Label>
              <Input
                id="auto_start_time"
                type="time"
                value={autoSettings.auto_start_time}
                onChange={(e) => handleAutoInputChange('auto_start_time', e.target.value)}
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">
                Tijd waarop automatisch tijdregistratie start
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="auto_stop_time">
                <Clock className="h-4 w-4 inline mr-1" />
                Stop Tijd
              </Label>
              <Input
                id="auto_stop_time"
                type="time"
                value={autoSettings.auto_stop_time}
                onChange={(e) => handleAutoInputChange('auto_stop_time', e.target.value)}
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">
                Na deze tijd mag geen nieuw vertrek meer worden meegenomen
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="idle_timeout_minutes">Inactiviteit timeout (minuten)</Label>
            <Input
              id="idle_timeout_minutes"
              type="number"
              min="5"
              max="60"
              value={autoSettings.idle_timeout_minutes}
              onChange={(e) => handleAutoInputChange('idle_timeout_minutes', parseInt(e.target.value) || 15)}
            />
            <p className="text-xs text-muted-foreground">
              Stop tijdregistratie als chauffeur zo lang inactief is
            </p>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg space-y-2">
            <h4 className="font-medium text-blue-900">Hoe het werkt:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Tijdregistratie start automatisch wanneer chauffeurs actief worden na starttijd</li>
              <li>• Registratie stopt automatisch bij inactiviteit of na stoptijd</li>
              <li>• Chauffeurs ontvangen meldingen wanneer registratie start/stopt</li>
              <li>• Handmatige tijdregistratie kan nog steeds door chauffeurs worden gebruikt</li>
            </ul>
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Opslaan...' : 'Automatische Instellingen Opslaan'}
          </Button>
        </>
      )}
    </form>
  );
};

export default TimeTrackingSettings;