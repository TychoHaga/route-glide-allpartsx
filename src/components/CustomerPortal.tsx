import { useEffect, useState } from 'react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Package, MapPin, Clock, Calendar, LogOut, Map as MapIcon, Camera, Truck, CheckCircle2, AlertTriangle, RefreshCw, User, Phone, Mail, ChevronDown, ChevronUp, Save } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { toast } from '@/hooks/use-toast';
import { MapView } from '@/components/maps/MapView';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { safeLocalStorage } from '@/utils/browserStorage';
import CustomerAnnouncements from '@/components/customer/CustomerAnnouncements';
import { TaskPhotoGallery } from '@/components/common/TaskPhotoGallery';
import { getSignedPhotoUrl } from '@/hooks/useSignedPhotoUrls';

interface CustomerUser {
  id: string;
  customer_id: string;
  email: string;
  phone_number: string | null;
  company_id: string;
}

interface DeliveryTracking {
  id: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'delayed';
  estimated_arrival: string | null;
  actual_arrival: string | null;
  stops_remaining: number | null;
  current_driver_location: any;
  notes: string | null;
  created_at: string;
  route_id: string;
  scheduled_time: string | null; // from driver_route_order
  routes: {
    name: string;
  };
  tasks: {
    photo_url: string | null;
    photo_urls: string[] | null;
    signature_url: string | null;
  } | null;
  history_photos?: string[] | null;
}

const StatusIcon = ({ status }: { status: string }) => {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-5 w-5" />;
    case 'in_progress':
      return <Truck className="h-5 w-5" />;
    case 'delayed':
      return <AlertTriangle className="h-5 w-5" />;
    default:
      return <Package className="h-5 w-5" />;
  }
};

const shouldShowCustomerMap = (
  delivery: DeliveryTracking,
  customerMapEnabled: boolean | undefined,
) => Boolean(delivery.current_driver_location) && customerMapEnabled !== false;

export const CustomerPortal = () => {
  const { user } = useSimpleAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [deliveries, setDeliveries] = useState<DeliveryTracking[]>([]);
  const [customerLocation, setCustomerLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [now, setNow] = useState(() => new Date());
  
  const { settings: featureSettings, loading: settingsLoading } = useFeatureSettings(customerUser?.company_id);

  // Tick every 30s so delay banners update in real-time
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadCustomerData();
  }, [user]);

  useEffect(() => {
    if (!customerUser) return;
    const interval = setInterval(() => {
      loadDeliveries();
    }, 60000);
    return () => clearInterval(interval);
  }, [customerUser]);

  useEffect(() => {
    if (!deliveries || deliveries.length === 0 || !customerUser) return;
    const channel = supabase
      .channel(`customer-delivery-${customerUser.company_id}-${customerUser.customer_id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'customer_delivery_tracking',
          filter: `customer_id=eq.${customerUser.customer_id}`
        },
        (payload) => {
          setDeliveries(prev => 
            prev.map(d => 
              d.id === payload.new.id ? { ...d, ...payload.new as DeliveryTracking } : d
            )
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [deliveries, customerUser]);

  const loadCustomerData = async () => {
    if (!user?.id) return;
    try {
      setError(null);
      const { data: customerData, error: customerError } = await supabase
        .from('customer_users')
        .select('id, customer_id, email, phone_number, company_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (customerError) throw customerError;
      if (!customerData) {
        setError('Klantaccount niet gevonden. Neem contact op met de leverancier.');
        return;
      }
      setCustomerUser(customerData);
      await loadCustomerLocation(customerData.customer_id);
      await loadDeliveries(customerData.customer_id);
    } catch (error) {
      console.error('Error loading customer data:', error);
      setError('Kon gegevens niet laden. Probeer het later opnieuw.');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomerLocation = async (customerId: string) => {
    try {
      const { data: customer } = await supabase
        .from('customers')
        .select('address')
        .eq('id', customerId)
        .maybeSingle();
      if (!customer?.address) return;
      const { data: cached } = await supabase
        .from('geocoding_cache')
        .select('latitude, longitude')
        .eq('address', customer.address)
        .maybeSingle();
      if (cached) {
        setCustomerLocation({ latitude: cached.latitude, longitude: cached.longitude });
        return;
      }
      const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
      if (mapboxToken) {
        const response = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(customer.address)}.json?access_token=${mapboxToken}&limit=1`
        );
        const data = await response.json();
        if (data.features && data.features.length > 0) {
          const [lng, lat] = data.features[0].center;
          setCustomerLocation({ latitude: lat, longitude: lng });
          await supabase.from('geocoding_cache').upsert({
            address: customer.address,
            latitude: lat,
            longitude: lng
          }, { onConflict: 'address' });
        }
      }

    } catch (error) {
      console.error('Error loading customer location:', error);
    }
  };

  const loadDeliveries = async (customerId?: string) => {
    const targetCustomerId = customerId || customerUser?.customer_id;
    if (!targetCustomerId) return;
    try {
      const { data, error } = await supabase
        .from('customer_delivery_tracking')
        .select(`
          *,
          routes (name),
          tasks!fk_customer_delivery_tracking_task (photo_url, photo_urls, signature_url)
        `)
        .eq('customer_id', targetCustomerId)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;

      // Enrich with scheduled_time from driver_route_order (earliest per route)
      const deliveriesData = (data || []).map(d => ({ ...d, scheduled_time: null })) as DeliveryTracking[];
      const routeIds = [...new Set(deliveriesData.map(d => d.route_id))];
      
      if (routeIds.length > 0) {
        const { data: routeOrders } = await supabase
          .from('driver_route_order')
          .select('route_id, scheduled_time')
          .in('route_id', routeIds)
          .not('scheduled_time', 'is', null)
          .order('scheduled_time', { ascending: true });
        
        const scheduleMap = new Map<string, string>();
        (routeOrders || []).forEach(ro => {
          // Keep only the first (earliest) per route_id
          if (ro.scheduled_time && !scheduleMap.has(ro.route_id)) {
            scheduleMap.set(ro.route_id, ro.scheduled_time);
          }
        });

        deliveriesData.forEach(d => {
          d.scheduled_time = scheduleMap.get(d.route_id) || null;
        });
      }

      // Fallback: fetch visit history (last 7 days) for this customer to show photos
      // even when the original task has been deleted by the daily cleanup.
      try {
        const { data: visits } = await supabase
          .from('customer_visit_history')
          .select('route_id, visit_date, photos, created_at')
          .eq('customer_id', targetCustomerId)
          .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
          .order('created_at', { ascending: false });

        if (visits && visits.length > 0) {
          deliveriesData.forEach(d => {
            const dDate = new Date(d.created_at).toISOString().split('T')[0];
            const match = visits.find(v =>
              v.route_id === d.route_id &&
              (v.visit_date === dDate || Math.abs(new Date(v.created_at).getTime() - new Date(d.created_at).getTime()) < 24 * 60 * 60 * 1000)
            );
            if (match?.photos?.length) {
              d.history_photos = match.photos;
            }
          });
        }
      } catch (fallbackErr) {
        console.warn('Could not load visit history fallback:', fallbackErr);
      }

      setDeliveries(deliveriesData);
    } catch (error) {
      console.error('Error loading deliveries:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDeliveries();
    setTimeout(() => setRefreshing(false), 600);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast({ title: 'Uitgelogd', description: 'U bent succesvol uitgelogd' });
    } catch (error) {
      console.error('Error logging out:', error);
      toast({ title: 'Fout', description: 'Er is een fout opgetreden bij het uitloggen', variant: 'destructive' });
    }
  };

  const handleSaveProfile = async () => {
    if (!customerUser) return;
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('customer_users')
        .update({ phone_number: profilePhone || null })
        .eq('id', customerUser.id);
      if (error) throw error;
      setCustomerUser(prev => prev ? { ...prev, phone_number: profilePhone || null } : null);
      setEditingProfile(false);
      toast({ title: 'Profiel bijgewerkt', description: 'Je gegevens zijn opgeslagen.' });
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({ title: 'Fout', description: 'Kon profiel niet opslaan.', variant: 'destructive' });
    } finally {
      setSavingProfile(false);
    }
  };

  // Use the actual DB status. scheduled_time is informational only ("Gepland om 13:45"),
  // never overrides the real status — once the driver starts, customer must see "Onderweg".
  // Suppress 'delayed' status when ETA is close to scheduled time (< 15 min off).
  // This avoids showing "Vertraagd" while the driver is actually on time but the
  // server-side ETA snapshot is stale.
  const getEffectiveStatus = (delivery: DeliveryTracking): string => {
    if (delivery.status !== 'delayed') return delivery.status;
    if (!delivery.scheduled_time || !delivery.estimated_arrival) return delivery.status;
    try {
      const [h, m] = delivery.scheduled_time.split(':').map(Number);
      const scheduledDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
      const eta = new Date(delivery.estimated_arrival);
      const diffMin = (eta.getTime() - scheduledDate.getTime()) / 60000;
      if (diffMin < 15) return 'in_progress';
    } catch { /* ignore */ }
    return delivery.status;
  };

  const getScheduledTimeFormatted = (delivery: DeliveryTracking): string | null => {
    if (!delivery.scheduled_time) return null;
    const [hours, minutes] = delivery.scheduled_time.split(':').map(Number);
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  // Precise relative time for ETA — avoids "ongeveer 1 uur" voor 50 min e.d.
  const formatRelative = (target: Date): string => {
    const diffMs = target.getTime() - now.getTime();
    const past = diffMs < 0;
    const totalMin = Math.round(Math.abs(diffMs) / 60000);
    if (totalMin < 1) return past ? 'zojuist' : 'nu';
    let text: string;
    if (totalMin < 60) text = `${totalMin} min`;
    else {
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      text = m === 0 ? `${h} u` : `${h} u ${m} min`;
    }
    return past ? `${text} geleden` : `over ${text}`;
  };

  // Check if delivery is delayed: 5+ min past scheduled start and driver hasn't departed yet,
  // OR driver just departed after a delay (show for 2 min after departure = scheduled+7min)
  const getDelayBanner = (delivery: DeliveryTracking, effectiveStatus: string): string | null => {
    if (!delivery.scheduled_time) return null;
    const [hours, minutes] = delivery.scheduled_time.split(':').map(Number);
    const scheduledDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
    const delayThreshold = new Date(scheduledDate.getTime() + 5 * 60 * 1000); // +5 min
    const bannerEnd = new Date(scheduledDate.getTime() + 7 * 60 * 1000); // +7 min (5 delay + 2 grace)

    if (now >= delayThreshold && now < bannerEnd) {
      if (effectiveStatus === 'scheduled') {
        return 'De route is iets vertraagd. We doen ons best om zo snel mogelijk te bezorgen.';
      }
      if (effectiveStatus === 'in_progress') {
        return 'De chauffeur is vertrokken na een kleine vertraging. We doen ons best om zo snel mogelijk te bezorgen.';
      }
    }
    // Still show for scheduled even after 7min if driver still hasn't left
    if (now >= delayThreshold && effectiveStatus === 'scheduled') {
      return 'De route is vertraagd. We doen ons best om zo snel mogelijk te bezorgen.';
    }
    return null;
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'completed':
        return { label: 'Afgeleverd', bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800', badge: 'bg-success text-success-foreground', accent: 'hsl(var(--success))' };
      case 'in_progress':
        return { label: 'Onderweg', bg: 'bg-blue-50 dark:bg-blue-950/30', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-800', badge: 'bg-primary text-primary-foreground', accent: 'hsl(var(--primary))' };
      case 'delayed':
        return { label: 'Vertraagd', bg: 'bg-amber-50 dark:bg-amber-950/30', text: 'text-amber-700 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-800', badge: 'bg-warning text-warning-foreground', accent: 'hsl(var(--warning))' };
      default:
        return { label: 'Gepland', bg: 'bg-slate-50 dark:bg-slate-950/30', text: 'text-slate-600 dark:text-slate-400', border: 'border-slate-200 dark:border-slate-800', badge: 'bg-secondary text-secondary-foreground', accent: 'hsl(var(--muted-foreground))' };
    }
  };

  // Separate active (in_progress/delayed) from others based on effective status
  const activeDeliveries = deliveries.filter(d => {
    const eff = getEffectiveStatus(d);
    return eff === 'in_progress' || eff === 'delayed';
  });
  const scheduledDeliveries = deliveries.filter(d => getEffectiveStatus(d) === 'scheduled');
  const otherDeliveries = deliveries.filter(d => {
    const eff = getEffectiveStatus(d);
    return eff !== 'in_progress' && eff !== 'delayed' && eff !== 'scheduled';
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-3 bg-background">
        <div className="relative">
          <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        </div>
        <p className="text-sm text-muted-foreground animate-pulse">Leveringen laden...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <Package className="h-8 w-8 text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-1">Er ging iets mis</h2>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button 
              onClick={() => { setError(null); setLoading(true); loadCustomerData(); }} 
              className="w-full h-12 touch-manipulation"
            >
              Opnieuw proberen
            </Button>
            <Button onClick={handleLogout} variant="ghost" className="w-full h-12 touch-manipulation text-muted-foreground">
              <LogOut className="h-4 w-4 mr-2" />
              Uitloggen
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-safe-area-inset-bottom">
      
      
      {/* Header */}
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-lg mx-auto px-4 pl-16 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground font-heading">Mijn Leveringen</h1>
            <p className="text-xs text-muted-foreground">Afgelopen 7 dagen</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRefresh}
              className="h-10 w-10 rounded-xl touch-manipulation"
              disabled={refreshing}
            >
              <RefreshCw className={`h-4 w-4 text-muted-foreground ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 pb-8 space-y-4">
        {/* Welcome banner - shown once via localStorage */}
        {safeLocalStorage.getItem('customer_welcome_dismissed') !== 'true' && (
          <Card className="border-primary/20 bg-primary/5 relative">
            <CardContent className="p-3.5">
              <button 
                onClick={() => { safeLocalStorage.setItem('customer_welcome_dismissed', 'true'); window.location.reload(); }}
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground text-xs p-1"
                aria-label="Sluiten"
              >✕</button>
              <p className="text-sm font-semibold text-foreground mb-1">👋 Welkom bij uw leveringsportaal</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hier ziet u uw leveringen van de afgelopen 7 dagen. De statuskleuren betekenen:
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                <Badge className="bg-secondary text-secondary-foreground text-[10px]">⬜ Gepland</Badge>
                <Badge className="bg-primary text-primary-foreground text-[10px]">🔵 Onderweg</Badge>
                <Badge className="bg-warning text-warning-foreground text-[10px]">🟡 Vertraagd</Badge>
                <Badge className="bg-success text-success-foreground text-[10px]">🟢 Afgeleverd</Badge>
              </div>
            </CardContent>
          </Card>
        )}
        {/* Customer Announcements */}
        {customerUser && <CustomerAnnouncements companyId={customerUser.company_id} />}

        {/* Profile section */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <button
            onClick={() => {
              setShowProfile(!showProfile);
              if (!showProfile && customerUser) {
                setProfilePhone(customerUser.phone_number || '');
              }
            }}
            className="w-full flex items-center justify-between px-4 py-3 touch-manipulation"
            aria-label="Profiel tonen of verbergen"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <User className="h-4 w-4 text-primary" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-foreground">Mijn profiel</p>
                <p className="text-xs text-muted-foreground">{customerUser?.email}</p>
              </div>
            </div>
            {showProfile ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {showProfile && customerUser && (
            <div className="border-t border-border px-4 py-3 space-y-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-foreground">{customerUser.email}</span>
                </div>

                {editingProfile ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <Input
                        type="tel"
                        placeholder="Telefoonnummer"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        className="h-9 text-sm"
                        aria-label="Telefoonnummer"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleSaveProfile}
                        disabled={savingProfile}
                        className="h-8 text-xs touch-manipulation"
                      >
                        {savingProfile ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                        Opslaan
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingProfile(false)}
                        className="h-8 text-xs touch-manipulation"
                      >
                        Annuleren
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-foreground">
                        {customerUser.phone_number || <span className="text-muted-foreground italic">Niet ingesteld</span>}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setProfilePhone(customerUser.phone_number || '');
                        setEditingProfile(true);
                      }}
                      className="h-7 text-xs text-primary touch-manipulation"
                    >
                      Bewerken
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {deliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-20 w-20 rounded-3xl bg-muted/50 flex items-center justify-center mb-4">
              <Package className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <h2 className="text-base font-semibold text-foreground mb-1">Geen leveringen</h2>
            <p className="text-sm text-muted-foreground max-w-[250px]">
              Je hebt geen leveringen in de afgelopen 7 dagen
            </p>
          </div>
        ) : (
          <>
            {/* Active deliveries - hero cards */}
            {activeDeliveries.length > 0 && (
              <div className="space-y-3">
                {activeDeliveries.map((delivery) => {
                  const effectiveStatus = getEffectiveStatus(delivery);
                  const config = getStatusConfig(effectiveStatus);
                  return (
                    <div
                      key={delivery.id}
                      className={`rounded-2xl border-2 ${config.border} ${config.bg} overflow-hidden transition-all`}
                    >
                      {/* Status banner */}
                      <div className="px-4 pt-4 pb-3">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2.5">
                            <div className={`h-10 w-10 rounded-xl ${config.badge} flex items-center justify-center`}>
                              <StatusIcon status={delivery.status} />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-foreground">{delivery.routes.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(delivery.created_at), 'd MMM', { locale: nl })}
                              </p>
                            </div>
                          </div>
                          <Badge className={`${config.badge} text-xs font-semibold px-2.5 py-1 rounded-lg`}>
                            {config.label}
                          </Badge>
                        </div>

                        {/* Progress info */}
                        <div className="space-y-2">
                          {(() => {
                            const delayMsg = getDelayBanner(delivery, effectiveStatus);
                            return delayMsg ? (
                              <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                                <span className="text-xs text-amber-700 dark:text-amber-300">{delayMsg}</span>
                              </div>
                            ) : null;
                          })()}
                          {delivery.stops_remaining !== null && (
                            <div className={`flex items-center gap-2 ${config.text}`}>
                              <MapPin className="h-4 w-4 flex-shrink-0" />
                              <span className="text-sm font-semibold">
                                Nog {delivery.stops_remaining} stop{delivery.stops_remaining !== 1 ? 's' : ''}
                              </span>
                            </div>
                          )}

                          {delivery.estimated_arrival && (
                            <div className="flex items-center gap-2 text-foreground">
                              <Clock className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                              <span className="text-sm">
                                Verwacht om{' '}
                                <span className="font-bold text-primary">
                                  {format(new Date(delivery.estimated_arrival), 'HH:mm')}
                                </span>
                                <span className="text-muted-foreground ml-1 text-xs">
                                  ({formatRelative(new Date(delivery.estimated_arrival))})
                                </span>
                              </span>
                            </div>
                          )}

                          {!delivery.estimated_arrival && delivery.stops_remaining !== null && delivery.stops_remaining > 0 && (
                            <div className="flex items-center gap-2 text-foreground">
                              <Clock className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                              <span className="text-sm">
                                Geschat <span className="font-semibold">~{delivery.stops_remaining * 3} min</span>
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Live map - show by default unless explicitly disabled */}
                      {shouldShowCustomerMap(delivery, featureSettings?.customer_map_enabled) && (
                        <div className="border-t border-border/50">
                          <div className="px-4 py-2 flex items-center gap-2">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                            </span>
                            <span className="text-xs font-medium text-muted-foreground">Live tracking</span>
                            {delivery.current_driver_location.timestamp && (
                              <span className="text-[10px] text-muted-foreground/60">
                                · {formatRelative(new Date(delivery.current_driver_location.timestamp))}
                              </span>
                            )}
                          </div>
                          <MapView
                            markers={[
                              {
                                id: 'driver',
                                latitude: delivery.current_driver_location.latitude,
                                longitude: delivery.current_driver_location.longitude,
                                label: 'Chauffeur',
                                icon: 'truck',
                                popup: `🚚 Onderweg · ${delivery.current_driver_location.timestamp
                                  ? format(new Date(delivery.current_driver_location.timestamp), 'HH:mm')
                                  : ''}`
                              },
                              ...(customerLocation ? [{
                                id: 'customer',
                                latitude: customerLocation.latitude,
                                longitude: customerLocation.longitude,
                                label: 'Uw locatie',
                                icon: 'garage' as const,
                                popup: '🏠 Uw afleveradres'
                              }] : [])
                            ]}
                            height="220px"
                            zoom={13}
                          />
                        </div>
                      )}

                      {delivery.notes && (
                        <div className="px-4 py-3 border-t border-border/50">
                          <p className="text-xs text-muted-foreground">{delivery.notes}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Scheduled deliveries - not yet started */}
            {scheduledDeliveries.length > 0 && (
              <div className="space-y-2">
                {activeDeliveries.length > 0 && (
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 pt-2">
                    Gepland
                  </p>
                )}
                {scheduledDeliveries.map((delivery) => {
                  const config = getStatusConfig('scheduled');
                  const scheduledTime = getScheduledTimeFormatted(delivery);
                  return (
                    <div
                      key={delivery.id}
                      className="rounded-xl border border-border bg-card p-3.5 space-y-2 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`h-9 w-9 rounded-lg ${config.bg} ${config.text} flex items-center justify-center flex-shrink-0 border ${config.border}`}>
                            <StatusIcon status="scheduled" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{delivery.routes.name}</p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3 flex-shrink-0" />
                              <span>{format(new Date(delivery.created_at), 'EEEE d MMM', { locale: nl })}</span>
                            </div>
                          </div>
                        </div>
                        <Badge className={`${config.badge} text-[11px] font-medium px-2 py-0.5 rounded-md flex-shrink-0`}>
                          {config.label}
                        </Badge>
                      </div>
                      {scheduledTime && (
                        <div className="flex items-center gap-2 text-sm pl-[46px]">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="text-muted-foreground">
                            Vertrekt om <span className="font-semibold text-foreground">{scheduledTime}</span>
                          </span>
                        </div>
                      )}
                      {(() => {
                        const delayMsg = getDelayBanner(delivery, 'scheduled');
                        return delayMsg ? (
                          <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 ml-[46px]">
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                            <span className="text-xs text-amber-700 dark:text-amber-300">{delayMsg}</span>
                          </div>
                        ) : null;
                      })()}

                    </div>
                  );
                })}
              </div>
            )}

            {/* Other deliveries - compact list */}
            {otherDeliveries.length > 0 && (
              <div className="space-y-2">
                {(activeDeliveries.length > 0 || scheduledDeliveries.length > 0) && (
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 pt-2">
                    Eerdere leveringen
                  </p>
                )}
                {otherDeliveries.map((delivery) => {
                  const config = getStatusConfig(delivery.status);
                  return (
                    <div
                      key={delivery.id}
                      className="rounded-xl border border-border bg-card p-3.5 space-y-3 transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`h-9 w-9 rounded-lg ${config.bg} ${config.text} flex items-center justify-center flex-shrink-0 border ${config.border}`}>
                            <StatusIcon status={delivery.status} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{delivery.routes.name}</p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3 flex-shrink-0" />
                              <span>{format(new Date(delivery.created_at), 'EEEE d MMM', { locale: nl })}</span>
                            </div>
                          </div>
                        </div>
                        <Badge className={`${config.badge} text-[11px] font-medium px-2 py-0.5 rounded-md flex-shrink-0`}>
                          {config.label}
                        </Badge>
                      </div>

                      {delivery.actual_arrival && (
                        <div className="flex items-center gap-2 text-xs pl-[46px]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-success flex-shrink-0" />
                          <span className="text-muted-foreground">
                            Afgeleverd om <span className="font-medium text-foreground">{format(new Date(delivery.actual_arrival), 'HH:mm')}</span>
                          </span>
                        </div>
                      )}

                      {(() => {
                        const taskPhotos = delivery.tasks?.photo_urls?.length
                          ? delivery.tasks.photo_urls
                          : delivery.tasks?.photo_url
                            ? [delivery.tasks.photo_url]
                            : [];
                        const photos = taskPhotos.length > 0
                          ? taskPhotos
                          : (delivery.history_photos || []);
                        return photos.length > 0 ? (
                          <div className="pl-[46px]">
                            <TaskPhotoGallery
                              refs={photos}
                              alt="Foto"
                              thumbClassName="h-10 w-10 rounded-md object-cover border border-border hover:ring-2 hover:ring-primary transition-shadow touch-manipulation cursor-pointer"
                            />
                          </div>
                        ) : null;
                      })()}

                      {delivery.tasks?.signature_url && (
                        <div className="pl-[46px]">
                          <button
                            onClick={async () => {
                              const url = await getSignedPhotoUrl(delivery.tasks!.signature_url!);
                              if (url) window.open(url, '_blank');
                            }}
                            className="flex items-center gap-1.5 text-xs text-primary font-medium touch-manipulation hover:underline"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            Handtekening bekijken
                          </button>
                        </div>
                      )}

                      {delivery.notes && (
                        <div className="pl-[46px]">
                          <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg px-2.5 py-2">{delivery.notes}</p>
                        </div>
                      )}

                      {/* Driver location hidden after completion — only photo matters */}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
