import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useDriverRoutes } from '@/hooks/useDriverRoutes';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';

import { PullToRefresh } from '@/components/mobile/PullToRefresh';
import { CompactStatusBar } from '@/components/driver/CompactStatusBar';
import CompanyCallButton from '@/components/CompanyCallButton';
import DriverInsights from '@/components/driver/DriverInsights';
import DailyDriverSelection from '@/components/driver/DailyDriverSelection';
import DriverAnnouncements from '@/components/driver/DriverAnnouncements';
import { useSharedDrivers } from '@/hooks/useSharedDrivers';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';
import { Skeleton } from '@/components/ui/skeleton-loader';
import { supabase } from '@/integrations/supabase/client';
import { Route, Clock, ChevronRight, CheckCircle, Sun, CloudSun, Moon, Cloud, CloudRain, CloudSnow, CloudLightning, Droplets, Wind, Thermometer } from 'lucide-react';

interface WeatherData {
  temperature: number;
  weatherCode: number;
  windSpeed: number;
  precipitation: number;
}

const getWeatherIcon = (code: number) => {
  if (code <= 1) return Sun;
  if (code <= 3) return CloudSun;
  if (code <= 48) return Cloud;
  if (code <= 67) return CloudRain;
  if (code <= 77) return CloudSnow;
  if (code <= 99) return CloudLightning;
  return Cloud;
};

const getWeatherLabel = (code: number) => {
  if (code === 0) return 'Helder';
  if (code <= 3) return 'Bewolkt';
  if (code <= 48) return 'Mistig';
  if (code <= 55) return 'Motregen';
  if (code <= 67) return 'Regen';
  if (code <= 77) return 'Sneeuw';
  if (code <= 99) return 'Onweer';
  return 'Bewolkt';
};

const DriverHomeDashboard = () => {
  const { user } = useSimpleAuth();
  const { routes, tasks, loading, syncData } = useDriverRoutes(user?.id);
  const { triggerHapticFeedback } = useMobileFeatures();
  const { drivers: sharedDriversList, selectedDriverName } = useSharedDrivers();
  const navigate = useNavigate();
  const [routeOrdering, setRouteOrdering] = useState<any[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [showDriverSelection, setShowDriverSelection] = useState(false);
  const { timeSettings, activeEntry, startTimeEntry } = useTimeTracking();
  const { settings: featureSettings } = useFeatureSettings();

  // Start location tracking from Home dashboard so it works regardless of which page the driver views
  useLocationTracking();

  // Auto-start time tracking for drivers
  useEffect(() => {
    if (user && timeSettings?.time_tracking_enabled && featureSettings?.auto_time_tracking_enabled && !activeEntry) {
      startTimeEntry(undefined, 'Automatisch gestart bij inloggen', true);
    }
  }, [user, timeSettings?.time_tracking_enabled, featureSettings?.auto_time_tracking_enabled, activeEntry]);

  // Check if driver needs to select their identity
  useEffect(() => {
    if (!user) return;

    const selectedDriverId =
      safeLocalStorage.getItem('selectedDriverId') ||
      safeSessionStorage.getItem('selectedDriverId');

    if (!selectedDriverId && sharedDriversList.length > 0) {
      setShowDriverSelection(true);
    }
  }, [user, sharedDriversList]);

  // Fetch weather from Open-Meteo (free, no API key)
  useEffect(() => {
    const fetchWeather = async () => {
      try {
        // Default: Netherlands center. Try geolocation first.
        let lat = 52.09;
        let lon = 5.12;
        
        if (navigator.geolocation) {
          try {
            const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
              navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3000 })
            );
            lat = pos.coords.latitude;
            lon = pos.coords.longitude;
          } catch { /* use default */ }
        }

        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,precipitation&timezone=auto`
        );
        const data = await res.json();
        if (data.current) {
          setWeather({
            temperature: Math.round(data.current.temperature_2m),
            weatherCode: data.current.weather_code,
            windSpeed: Math.round(data.current.wind_speed_10m),
            precipitation: data.current.precipitation,
          });
        }
      } catch (err) {
        console.error('Weather fetch failed:', err);
      }
    };
    fetchWeather();
  }, []);

  useEffect(() => {
    const loadRouteOrdering = async () => {
      if (!user?.id) return;
      const { data } = await supabase
        .from('driver_route_order')
        .select('*')
        .eq('driver_id', user.id)
        .order('sort_order');
      if (data) setRouteOrdering(data);
    };
    loadRouteOrdering();
  }, [user?.id]);

  const userRoutes = useMemo(() => {
    const activeRoutes = routes.filter(r => r.is_active);
    if (routeOrdering.length === 0) return activeRoutes;
    const orderMap = new Map(routeOrdering.map(ro => [ro.route_id, ro]));
    const withTime: any[] = [];
    const withoutTime: any[] = [];
    activeRoutes.forEach(route => {
      const od = orderMap.get(route.id);
      if (od?.scheduled_time) withTime.push({ ...route, orderData: od });
      else withoutTime.push({ ...route, orderData: od });
    });
    withTime.sort((a, b) => a.orderData.scheduled_time.localeCompare(b.orderData.scheduled_time));
    withoutTime.sort((a, b) => (a.orderData?.sort_order ?? 999) - (b.orderData?.sort_order ?? 999));
    return [...withTime, ...withoutTime];
  }, [routes, routeOrdering]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: 'Goedemorgen', icon: Sun };
    if (hour < 18) return { text: 'Goedemiddag', icon: CloudSun };
    return { text: 'Goedenavond', icon: Moon };
  };

  const greeting = getGreeting();
  const GreetingIcon = greeting.icon;

  const stats = useMemo(() => {
    const pending = tasks.filter(t => t.status === 'pending').length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    return { pending, completed, total: pending + completed };
  }, [tasks]);

  // Find next route (first with pending tasks)
  const nextRoute = useMemo(() => {
    for (const route of userRoutes) {
      const routeTasks = tasks.filter(t => t.route_id === route.id);
      const pending = routeTasks.filter(t => t.status === 'pending').length;
      if (pending > 0) {
        const orderData = routeOrdering.find(ro => ro.route_id === route.id);
        return { ...route, pending, total: routeTasks.length, scheduledTime: orderData?.scheduled_time };
      }
    }
    return null;
  }, [userRoutes, tasks, routeOrdering]);

  if (showDriverSelection) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <DailyDriverSelection onDriverSelected={() => setShowDriverSelection(false)} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-background pb-20">
        <div className="mobile-container pt-16 space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background pb-20">
      

      <PullToRefresh onRefresh={async () => {
        await triggerHapticFeedback();
        await syncData();
      }}>
        <div className="mobile-container pt-14 pb-4 space-y-4">
          {/* Greeting + Weather */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GreetingIcon className="h-5 w-5 text-primary" />
              <div>
                <h1 className="text-lg font-bold text-foreground">{greeting.text}</h1>
                <p className="text-xs text-muted-foreground">
                  {selectedDriverName || user?.name || user?.email}
                </p>
                <p className="text-[11px] text-muted-foreground capitalize">{new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {weather && (() => {
                const WeatherIcon = getWeatherIcon(weather.weatherCode);
                return (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/50 border border-border/50">
                    <WeatherIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-semibold text-foreground">{weather.temperature}°</span>
                    <span className="text-[10px] text-muted-foreground hidden min-[360px]:inline">{getWeatherLabel(weather.weatherCode)}</span>
                  </div>
                );
              })()}
              <CompanyCallButton className="h-9 w-9 flex-shrink-0" size="sm" variant="ghost" />
            </div>
          </div>

          {/* Weather details strip */}
          {weather && (
            <div className="flex items-center gap-4 px-3 py-2 rounded-lg bg-muted/30 border border-border/30 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <Wind className="h-3 w-3" />
                {weather.windSpeed} km/u
              </span>
              {weather.precipitation > 0 && (
                <span className="flex items-center gap-1">
                  <Droplets className="h-3 w-3" />
                  {weather.precipitation} mm
                </span>
              )}
              <span className="ml-auto font-medium">{getWeatherLabel(weather.weatherCode)}</span>
            </div>
          )}

          {/* Announcements */}
          <DriverAnnouncements />

          {/* Status Bar */}
          <CompactStatusBar />

          {/* Driver Insights */}
          <DriverInsights tasks={tasks} routeCount={userRoutes.length} />

          {/* Next Route Card */}
          {nextRoute && (
            <Card
              className="cursor-pointer hover:shadow-md transition-all border-primary/20 bg-primary/5"
              onClick={async () => {
                await triggerHapticFeedback();
                navigate(`/routes/${nextRoute.id}`);
              }}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-primary uppercase tracking-wider">Volgende route</span>
                  {nextRoute.scheduledTime && (
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-primary/30 text-primary">
                      <Clock className="w-2.5 h-2.5 mr-0.5" />
                      {nextRoute.scheduledTime}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{nextRoute.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {nextRoute.pending} stop{nextRoute.pending !== 1 ? 's' : ''} resterend
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-primary" />
                </div>
              </CardContent>
            </Card>
          )}

          {/* All done card */}
          {stats.total > 0 && stats.pending === 0 && (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-4 text-center">
                <CheckCircle className="h-8 w-8 text-primary mx-auto mb-2" />
                <p className="font-semibold text-foreground">Alle stops afgerond!</p>
                <p className="text-xs text-muted-foreground mt-1">{stats.completed} taken voltooid vandaag</p>
              </CardContent>
            </Card>
          )}

          {/* Routes Overview */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-foreground">Routes</h2>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-primary h-7 px-2"
                onClick={() => navigate('/routes')}
              >
                Bekijk alles
                <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
              </Button>
            </div>
            <div className="space-y-1.5">
              {userRoutes.slice(0, 4).map((route) => {
                const routeTasks = tasks.filter(t => t.route_id === route.id);
                const pending = routeTasks.filter(t => t.status === 'pending').length;
                const completed = routeTasks.filter(t => t.status === 'completed').length;
                const total = routeTasks.length;
                const orderData = routeOrdering.find(ro => ro.route_id === route.id);

                return (
                  <Card
                    key={route.id}
                    className="cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={async () => {
                      await triggerHapticFeedback();
                      navigate(`/routes/${route.id}`);
                    }}
                  >
                    <CardContent className="p-2.5">
                      <div className="flex items-center gap-2">
                        {orderData?.scheduled_time && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 font-medium flex-shrink-0">
                            <Clock className="w-2.5 h-2.5 mr-0.5" />
                            {orderData.scheduled_time}
                          </Badge>
                        )}
                        <Route className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <span className="font-medium text-sm truncate flex-1">{route.name}</span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 flex-shrink-0">
                          {completed}/{total}
                        </Badge>
                      </div>
                      {total > 0 && (
                        <div className="w-full bg-muted rounded-full h-1 mt-1.5">
                          <div
                            className="bg-primary h-1 rounded-full transition-all duration-300"
                            style={{ width: `${(completed / total) * 100}%` }}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {userRoutes.length === 0 && (
                <Card>
                  <CardContent className="p-6 text-center">
                    <Route className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-muted-foreground text-sm">Geen routes beschikbaar</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </PullToRefresh>
    </div>
  );
};

export default DriverHomeDashboard;
