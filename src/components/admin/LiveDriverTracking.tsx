import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { isSuperAdmin } from '@/types/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, MapPin, Clock, Gauge, Battery, Home, Map as MapIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { reverseGeocode } from '@/utils/geocoding';
import { MapView } from '@/components/maps/MapView';
import { logger } from '@/utils/logger';

interface DriverLocation {
  id: string;
  driver_id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  heading?: number;
  speed?: number;
  timestamp: string;
  is_active: boolean;
  battery_level?: number;
  route_id?: string;
  driver_name: string;
  route_name?: string;
  company_name: string;
  address?: string;
}

export const LiveDriverTracking = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [locations, setLocations] = useState<DriverLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [addressCache, setAddressCache] = useState<Record<string, string>>({});
  const [isConnected, setIsConnected] = useState(false);
  const lastRefreshTimeRef = React.useRef<number>(0);

  const fetchDriverLocations = async () => {
    try {
      logger.log('[LiveTracking] Fetching driver locations...');
      setLoading(true);
      
      const query = supabase
        .from('driver_locations')
        .select(`
          *,
          profiles!driver_id (name, company_id),
          routes (name),
          companies!company_id (name)
        `)
        .eq('is_active', true)
        .order('timestamp', { ascending: false });

      // Super admins can see all companies, others only their own
      if (!isSuperAdmin(user)) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('company_id')
          .eq('id', user?.id)
          .maybeSingle();
        
        if (profile?.company_id) {
          query.eq('company_id', profile.company_id);
        }
      }

      const { data, error } = await query;

      if (error) {
        console.error('[LiveTracking] Error fetching driver locations:', error);
        toast({
          title: "Fout bij laden",
          description: "Kon chauffeur locaties niet laden",
          variant: "destructive"
        });
        return;
      }

      logger.log(`[LiveTracking] Found ${data?.length || 0} active driver locations`);

      const formattedLocations: DriverLocation[] = (data || []).map((location: any) => ({
        id: location.id,
        driver_id: location.driver_id,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        heading: location.heading,
        speed: location.speed,
        timestamp: location.timestamp,
        is_active: location.is_active,
        battery_level: location.battery_level,
        route_id: location.route_id,
        driver_name: location.profiles?.name || 'Unknown Driver',
        route_name: location.routes?.name,
        company_name: location.companies?.name || 'Unknown Company'
      }));

      // Fetch addresses for locations
      const locationsWithAddresses = await Promise.all(
        formattedLocations.map(async (location) => {
          const coordKey = `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`;
          
          // Check cache first
          if (addressCache[coordKey]) {
            return { ...location, address: addressCache[coordKey] };
          }
          
          // Fetch address
          const address = await reverseGeocode(location.latitude, location.longitude);
          if (address) {
            setAddressCache(prev => ({ ...prev, [coordKey]: address }));
            return { ...location, address };
          }
          
          return location;
        })
      );

      setLocations(locationsWithAddresses);
      setLastUpdate(new Date());
    } catch (error) {
      console.error('Failed to fetch driver locations:', error);
      toast({
        title: "Fout",
        description: "Kon chauffeurlocaties niet ophalen",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const getLocationStatus = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 5) return { status: 'active', variant: 'default' as const };
    if (diffMins < 15) return { status: 'recent', variant: 'secondary' as const };
    return { status: 'stale', variant: 'destructive' as const };
  };

  const openInMaps = (lat: number, lng: number, driverName: string) => {
    const url = `https://www.google.com/maps?q=${lat},${lng}&t=m&z=16`;
    window.open(url, '_blank');
  };

  // Set up real-time subscription
  useEffect(() => {
    if (!user?.id) return;

    fetchDriverLocations();

    // Set up real-time subscription for both INSERT and UPDATE
    const channel = supabase
      .channel(`driver-locations-${user.company_id}`)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events
          schema: 'public',
          table: 'driver_locations',
        },
        (payload) => {
          logger.log('[LiveTracking] Real-time event:', payload.eventType, payload);
          
          // Throttle refreshes to max once per 30 seconds
          const now = Date.now();
          const timeSinceLastRefresh = now - lastRefreshTimeRef.current;
          
          // Refetch on any change to active locations, but throttled to 30 seconds
          if (payload.eventType === 'INSERT' || 
              (payload.eventType === 'UPDATE' && payload.new?.is_active)) {
            
            if (timeSinceLastRefresh >= 30000) {
              logger.log('[LiveTracking] Triggering refresh due to real-time event');
              lastRefreshTimeRef.current = now;
              fetchDriverLocations();
            } else {
              logger.log(`[LiveTracking] Skipping refresh, only ${Math.round(timeSinceLastRefresh / 1000)}s since last refresh`);
            }
          }
        }
      )
      .subscribe((status) => {
        logger.log('[LiveTracking] Subscription status:', status);
        setIsConnected(status === 'SUBSCRIBED');
      });

    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      logger.log('[LiveTracking] Auto-refresh triggered');
      lastRefreshTimeRef.current = Date.now();
      fetchDriverLocations();
    }, 30000);

    return () => {
      logger.log('[LiveTracking] Cleaning up subscriptions');
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [user?.id]);

  const mapMarkers = locations.map(location => {
    const { status } = getLocationStatus(location.timestamp);
    const color = status === 'active' ? '#22c55e' : status === 'recent' ? '#f59e0b' : '#ef4444';
    
    return {
      id: location.id,
      latitude: location.latitude,
      longitude: location.longitude,
      label: location.driver_name,
      color: color,
      popup: `
        ${location.route_name ? `Route: ${location.route_name}<br/>` : ''}
        ${location.address || 'Locatie onbekend'}<br/>
        ${formatTimestamp(location.timestamp)}
      `
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Live Chauffeur Tracking</h2>
          <p className="text-muted-foreground">
            Real-time locaties van actieve chauffeurs
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground'}`} />
            <div className="text-sm text-muted-foreground">
              {isConnected ? 'Live' : 'Offline'} • {lastUpdate.toLocaleTimeString()}
            </div>
          </div>
          <Button 
            onClick={fetchDriverLocations} 
            disabled={loading}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Ververs
          </Button>
        </div>
      </div>

      {loading && locations.length === 0 ? (
        <div className="text-center py-8">
          <div className="animate-spin mx-auto h-8 w-8 border-2 border-primary border-t-transparent rounded-full"></div>
          <p className="mt-4 text-muted-foreground">Locaties laden...</p>
        </div>
      ) : locations.length === 0 ? (
        <Card>
          <CardContent className="text-center py-8">
            <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Geen Actieve Chauffeurs</h3>
            <p className="text-muted-foreground">
              Er zijn momenteel geen chauffeurs die hun locatie delen.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="map" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="map">
              <MapIcon className="h-4 w-4 mr-2" />
              Kaart Weergave
            </TabsTrigger>
            <TabsTrigger value="list">
              <MapPin className="h-4 w-4 mr-2" />
              Lijst Weergave
            </TabsTrigger>
          </TabsList>

          <TabsContent value="map" className="mt-4">
            <MapView 
              markers={mapMarkers}
              height="600px"
              zoom={11}
            />
            <div className="mt-4 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-green-500"></div>
                <span>Actief (&lt;5 min)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-orange-500"></div>
                <span>Recent (5-15 min)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-500"></div>
                <span>Verouderd (&gt;15 min)</span>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="list" className="mt-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {locations.map((location) => {
                const { status, variant } = getLocationStatus(location.timestamp);
                
                return (
                  <Card key={location.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-base font-medium">
                            {location.driver_name}
                          </CardTitle>
                          {isSuperAdmin(user) && (
                            <p className="text-sm text-muted-foreground">
                              {location.company_name}
                            </p>
                          )}
                        </div>
                        <Badge variant={variant}>
                          {status}
                        </Badge>
                      </div>
                      {location.route_name && (
                        <p className="text-sm text-muted-foreground">
                          Route: {location.route_name}
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {location.address && (
                        <div className="flex items-start gap-2 text-sm">
                          <Home className="h-4 w-4 text-muted-foreground mt-0.5" />
                          <span className="text-foreground leading-relaxed">{location.address}</span>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className="font-mono text-xs text-muted-foreground">
                          {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>{formatTimestamp(location.timestamp)}</span>
                      </div>

                      {location.speed && (
                        <div className="flex items-center gap-2 text-sm">
                          <Gauge className="h-4 w-4 text-muted-foreground" />
                          <span>{Math.round(location.speed)} km/h</span>
                        </div>
                      )}

                      {location.battery_level && (
                        <div className="flex items-center gap-2 text-sm">
                          <Battery className="h-4 w-4 text-muted-foreground" />
                          <span>{location.battery_level}%</span>
                        </div>
                      )}

                      {location.accuracy && (
                        <div className="text-xs text-muted-foreground">
                          Accuracy: ±{Math.round(location.accuracy)}m
                        </div>
                      )}

                      <Button 
                        onClick={() => openInMaps(location.latitude, location.longitude, location.driver_name)}
                        variant="outline" 
                        size="sm" 
                        className="w-full mt-3"
                      >
                        <MapPin className="h-4 w-4 mr-2" />
                        Open in Maps
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};