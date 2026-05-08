import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Camera, Package, MapPin, Clock, Loader2, Users, PenTool, ScanLine, AlertTriangle, BarChart3, Plus, Trash2 } from 'lucide-react';
import { useFeatureSettings, DEFAULT_FAILURE_REASONS } from '@/hooks/useFeatureSettings';

interface CompanyFeatureSettingsProps {
  companyId?: string;
}

export const CompanyFeatureSettings: React.FC<CompanyFeatureSettingsProps> = ({ companyId }) => {
  const { settings, loading, updateSettings } = useFeatureSettings(companyId);
  const [newReason, setNewReason] = React.useState('');

  const reasons = settings?.failure_reasons && settings.failure_reasons.length > 0
    ? settings.failure_reasons
    : DEFAULT_FAILURE_REASONS;

  const addReason = () => {
    const label = newReason.trim();
    if (!label) return;
    if (reasons.some(r => r.label.toLowerCase() === label.toLowerCase())) return;
    updateSettings({ failure_reasons: [...reasons, { label }] });
    setNewReason('');
  };

  const removeReason = (label: string) => {
    updateSettings({ failure_reasons: reasons.filter(r => r.label !== label) });
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Instellingen laden...</span>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="text-center p-8">
        <p className="text-muted-foreground">Geen instellingen gevonden.</p>
      </div>
    );
  }

  const handleToggle = (field: string, value: boolean) => {
    updateSettings({ [field]: value });
  };

  const handleIntervalChange = (value: string) => {
    updateSettings({ location_update_interval: parseInt(value) });
  };

  const handleTrackingIntervalChange = (value: string) => {
    updateSettings({ tracking_update_interval_seconds: parseInt(value) });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Functie Instellingen</h2>
        <p className="text-muted-foreground">
          Beheer welke functies beschikbaar zijn voor dit bedrijf.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Aflevering & Foto's
          </CardTitle>
          <CardDescription>
            Instellingen voor afleveringsproces en fotodocumentatie
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Verplicht foto bij aflevering</Label>
              <p className="text-sm text-muted-foreground">
                Chauffeurs moeten een foto maken bij elke aflevering
              </p>
            </div>
            <Switch
              checked={settings.photo_required_on_delivery}
              onCheckedChange={(checked) => handleToggle('photo_required_on_delivery', checked)}
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Verplichte handtekening bij aflevering</Label>
              <p className="text-sm text-muted-foreground">
                Klant moet tekenen op het scherm als bewijs van ontvangst
              </p>
            </div>
            <Switch
              checked={settings.signature_required_on_delivery}
              onCheckedChange={(checked) => handleToggle('signature_required_on_delivery', checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Faalredenen bij levering
          </CardTitle>
          <CardDescription>
            Laat chauffeurs een reden selecteren wanneer een levering niet lukt
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Failure reasons inschakelen</Label>
              <p className="text-sm text-muted-foreground">
                Chauffeurs kunnen een reden selecteren wanneer een levering niet lukt
              </p>
            </div>
            <Switch
              checked={settings.failure_reasons_enabled}
              onCheckedChange={(checked) => handleToggle('failure_reasons_enabled', checked)}
            />
          </div>

          {settings.failure_reasons_enabled && (
            <>
              <Separator />
              <div className="space-y-3">
                <div>
                  <Label>Beschikbare redenen</Label>
                  <p className="text-sm text-muted-foreground">
                    Beheer welke redenen chauffeurs kunnen kiezen. "Anders" is altijd beschikbaar.
                  </p>
                </div>

                <div className="space-y-2">
                  {reasons.map((r) => (
                    <div
                      key={r.label}
                      className="flex items-center justify-between gap-2 p-2 rounded-md border bg-background"
                    >
                      <span className="text-sm">{r.label}</span>
                      <button
                        type="button"
                        onClick={() => removeReason(r.label)}
                        className="text-muted-foreground hover:text-destructive p-1"
                        aria-label={`Verwijder ${r.label}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-2 p-2 rounded-md border border-dashed bg-muted/30">
                    <span className="text-sm text-muted-foreground">Anders (vast)</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Input
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addReason(); } }}
                    placeholder="Nieuwe reden..."
                    maxLength={50}
                  />
                  <button
                    type="button"
                    onClick={addReason}
                    disabled={!newReason.trim()}
                    className="inline-flex items-center gap-1 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 hover:bg-primary/90"
                  >
                    <Plus className="h-4 w-4" /> Toevoegen
                  </button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            Barcode Scanning
          </CardTitle>
          <CardDescription>
            Scan barcodes bij aflevering ter verificatie
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Barcode scanning inschakelen</Label>
              <p className="text-sm text-muted-foreground">
                Chauffeurs kunnen een barcode scannen en vergelijken met klantgegevens
              </p>
            </div>
            <Switch
              checked={settings.barcode_scanning_enabled}
              onCheckedChange={(checked) => handleToggle('barcode_scanning_enabled', checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Retouren Beheer
          </CardTitle>
          <CardDescription>
            Instellingen voor retourproces en registratie
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Retouren functie inschakelen</Label>
              <p className="text-sm text-muted-foreground">
                Chauffeurs kunnen retouren melden via de app
              </p>
            </div>
            <Switch
              checked={settings.returns_enabled}
              onCheckedChange={(checked) => handleToggle('returns_enabled', checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Locatie Tracking
          </CardTitle>
          <CardDescription>
            Instellingen voor live locatie tracking en data gebruik
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Live locatie tracking</Label>
              <p className="text-sm text-muted-foreground">
                Real-time locatie van chauffeurs bijhouden
              </p>
            </div>
            <Switch
              checked={settings.live_location_enabled}
              onCheckedChange={(checked) => handleToggle('live_location_enabled', checked)}
            />
          </div>
          
          {settings.live_location_enabled && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label>Update interval</Label>
                <p className="text-sm text-muted-foreground">
                  Hoe vaak locatie updates worden verzonden (lagere waarden gebruiken meer data)
                </p>
                <Select 
                  value={settings.location_update_interval.toString()} 
                  onValueChange={handleIntervalChange}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">Elke 15 seconden (hoog verbruik)</SelectItem>
                    <SelectItem value="30">Elke 30 seconden (standaard)</SelectItem>
                    <SelectItem value="60">Elke 60 seconden (laag verbruik)</SelectItem>
                    <SelectItem value="120">Elke 2 minuten (zeer laag)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Tijdregistratie
          </CardTitle>
          <CardDescription>
            Instellingen voor automatische tijd tracking
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Automatische tijdregistratie</Label>
              <p className="text-sm text-muted-foreground">
                Automatisch tijd registreren op basis van locatie en route activiteit
              </p>
            </div>
            <Switch
              checked={settings.auto_time_tracking_enabled}
              onCheckedChange={(checked) => handleToggle('auto_time_tracking_enabled', checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Klant Tracking
          </CardTitle>
          <CardDescription>
            Laat klanten hun leveringen volgen met ETA en aantal stops
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Klant tracking inschakelen</Label>
              <p className="text-sm text-muted-foreground">
                Klanten kunnen via hun portaal live tracking zien met ETA
              </p>
            </div>
            <Switch
              checked={settings.customer_tracking_enabled}
              onCheckedChange={(checked) => handleToggle('customer_tracking_enabled', checked)}
            />
          </div>

          {settings.customer_tracking_enabled && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label>Update interval voor klanten</Label>
                <p className="text-sm text-muted-foreground">
                  Hoe vaak tracking informatie wordt bijgewerkt voor klanten (om server belasting te beperken)
                </p>
                <Select 
                  value={settings.tracking_update_interval_seconds?.toString() || '60'} 
                  onValueChange={handleTrackingIntervalChange}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">Elke 30 seconden (frequent)</SelectItem>
                    <SelectItem value="60">Elke minuut (standaard)</SelectItem>
                    <SelectItem value="120">Elke 2 minuten (laag verbruik)</SelectItem>
                    <SelectItem value="300">Elke 5 minuten (zeer laag)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Kaart weergave voor klanten</Label>
                  <p className="text-sm text-muted-foreground">
                    Toon live kaart met chauffeur locatie aan klanten (uitschakelen voor privacy)
                  </p>
                </div>
                <Switch
                  checked={settings.customer_map_enabled}
                  onCheckedChange={(checked) => handleToggle('customer_map_enabled', checked)}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Analytics & Besparingen
            <Badge variant="secondary" className="text-xs">Geschat</Badge>
          </CardTitle>
          <CardDescription>
            Stel de waarden in die worden gebruikt voor besparingsberekeningen in het analytics dashboard.
            Deze waarden kunnen per regio verschillen.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Brandstofprijs per liter (€)</Label>
            <p className="text-sm text-muted-foreground">
              Huidige brandstofprijs in jouw regio
            </p>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={settings.fuel_price_per_liter ?? 1.65}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val >= 0) {
                  updateSettings({ fuel_price_per_liter: val });
                }
              }}
              className="max-w-[200px]"
            />
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Kosten per minuut (€)</Label>
            <p className="text-sm text-muted-foreground">
              Geschatte kosten per minuut werktijd (loon + overhead)
            </p>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={settings.time_cost_per_minute ?? 0.50}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val >= 0) {
                  updateSettings({ time_cost_per_minute: val });
                }
              }}
              className="max-w-[200px]"
            />
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Geschat besparingspercentage (%)</Label>
            <p className="text-sm text-muted-foreground">
              Geschat percentage brandstof dat bespaard wordt door route-optimalisatie
            </p>
            <Input
              type="number"
              step="1"
              min="0"
              max="100"
              value={settings.fuel_saving_percentage ?? 5}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val) && val >= 0 && val <= 100) {
                  updateSettings({ fuel_saving_percentage: val });
                }
              }}
              className="max-w-[200px]"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};