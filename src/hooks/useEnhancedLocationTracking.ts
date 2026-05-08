import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { offlineDataService } from '@/services/OfflineDataService';
import { logger } from '@/utils/logger';

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading?: number;
  speed?: number;
  altitude?: number;
  timestamp: Date;
}

interface GeoFenceZone {
  id: string;
  latitude: number;
  longitude: number;
  radius: number;
}

interface GeoFenceEvent {
  zoneId: string;
  event: 'enter' | 'exit';
  timestamp: Date;
}

interface UseEnhancedLocationTrackingOptions {
  enableHighAccuracy?: boolean;
  updateInterval?: number;
  routeId?: string;
  backgroundTracking?: boolean;
  geoFencing?: {
    enabled: boolean;
    zones: GeoFenceZone[];
  };
}

export const useEnhancedLocationTracking = (options: UseEnhancedLocationTrackingOptions = {}) => {
  const { user } = useSimpleAuth();
  
  // Simplified state management
  const [isTracking, setIsTracking] = useState(false);
  const [lastLocation, setLastLocation] = useState<LocationData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [batteryOptimized, setBatteryOptimized] = useState(false);
  const [geoFenceEvents, setGeoFenceEvents] = useState<GeoFenceEvent[]>([]);

  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const lastGeoFenceCheck = useRef<Map<string, boolean>>(new Map());

  const {
    enableHighAccuracy = true,
    updateInterval = 30000,
    routeId,
    backgroundTracking = false,
    geoFencing = { enabled: false, zones: [] }
  } = options;

  // Enhanced location saving with offline support
  const saveLocationData = useCallback(async (location: LocationData) => {
    if (!user?.id || !user?.roles?.includes('driver')) return;

    const locationData = {
      user_id: user.id,
      route_id: routeId || null,
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      heading: location.heading || null,
      speed: location.speed || null,
      altitude: location.altitude || null,
      timestamp: location.timestamp.toISOString(),
      is_active: true
    };

    try {
      await offlineDataService.executeOperation('create', 'driver_locations', locationData);
    } catch (error) {
      logger.log('[LocationTracking] Saved location offline for later sync');
    }

    logger.log('[LocationTracking] Location saved');
  }, [user?.id, user?.role, routeId]);

  // Geo-fencing logic
  const checkGeoFencing = useCallback((location: LocationData) => {
    if (!geoFencing.enabled || geoFencing.zones.length === 0) return;

    geoFencing.zones.forEach(zone => {
      const distance = calculateDistance(
        location.latitude,
        location.longitude,
        zone.latitude,
        zone.longitude
      );

      const isInside = distance <= zone.radius;
      const wasInside = lastGeoFenceCheck.current.get(zone.id) || false;

      if (isInside !== wasInside) {
        const event = isInside ? 'enter' : 'exit';
        
        setGeoFenceEvents(prev => [...prev, {
          zoneId: zone.id,
          event,
          timestamp: new Date()
        }]);

        logger.log(`[LocationTracking] Geo-fence ${event} for zone ${zone.id}`);
        lastGeoFenceCheck.current.set(zone.id, isInside);
      }
    });
  }, [geoFencing.enabled, geoFencing.zones]);

  // Position handler with battery optimization
  const handlePositionUpdate = useCallback(async (position: GeolocationPosition) => {
    const location: LocationData = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      heading: position.coords.heading || undefined,
      speed: position.coords.speed || undefined,
      altitude: position.coords.altitude || undefined,
      timestamp: new Date()
    };

    // Battery optimization check
    let optimized = false;
    if (lastLocation) {
      const distance = calculateDistance(
        lastLocation.latitude,
        lastLocation.longitude,
        location.latitude,
        location.longitude
      );

      if (distance < 10 && location.accuracy > 100) {
        optimized = true;
      }
    }

    setLastLocation(location);
    setAccuracy(location.accuracy);
    setBatteryOptimized(optimized);
    setError(null);

    if (!optimized) {
      await saveLocationData(location);
      checkGeoFencing(location);
    }
  }, [lastLocation, saveLocationData, checkGeoFencing]);

  // Error handler
  const handleLocationError = useCallback((error: GeolocationPositionError) => {
    let errorMessage = 'Locatie fout';
    
    switch (error.code) {
      case error.PERMISSION_DENIED:
        errorMessage = 'Locatie toegang geweigerd';
        break;
      case error.POSITION_UNAVAILABLE:
        errorMessage = 'Locatie niet beschikbaar';
        break;
      case error.TIMEOUT:
        errorMessage = 'Locatie timeout';
        break;
    }

    setError(errorMessage);
  }, []);

  // Start tracking function
  const startLocationTracking = useCallback(async () => {
    if (!navigator.geolocation) {
      setError('Geolocation niet ondersteund');
      return;
    }

    setIsTracking(true);
    setError(null);

    // Request wake lock for background tracking
    if (backgroundTracking && 'wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        logger.log('[LocationTracking] Wake lock acquired');
      } catch (error) {
        logger.log('[LocationTracking] Wake lock failed:', error);
      }
    }

    // Get initial position
    navigator.geolocation.getCurrentPosition(
      handlePositionUpdate,
      handleLocationError,
      {
        enableHighAccuracy,
        timeout: 10000,
        maximumAge: 5000
      }
    );

    // Set up continuous tracking
    if (enableHighAccuracy) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        handlePositionUpdate,
        handleLocationError,
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 1000
        }
      );
    } else {
      intervalRef.current = setInterval(() => {
        navigator.geolocation.getCurrentPosition(
          handlePositionUpdate,
          handleLocationError,
          {
            enableHighAccuracy: false,
            timeout: 15000,
            maximumAge: updateInterval
          }
        );
      }, updateInterval);
    }

    // Register background sync
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        if ('sync' in (registration as any)) {
          await (registration as any).sync.register('location-sync');
        }
      } catch (error) {
        logger.log('[LocationTracking] Background sync failed:', error);
      }
    }
  }, [enableHighAccuracy, updateInterval, backgroundTracking, handlePositionUpdate, handleLocationError]);

  // Stop tracking function
  const stopLocationTracking = useCallback(async () => {
    setIsTracking(false);

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    if (wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
    }

    logger.log('[LocationTracking] Tracking stopped');
  }, []);

  // Get current location function
  const getCurrentLocationNow = useCallback(() => {
    if (!navigator.geolocation) return;
    
    navigator.geolocation.getCurrentPosition(
      handlePositionUpdate,
      handleLocationError,
      { enableHighAccuracy, timeout: 10000, maximumAge: 60000 }
    );
  }, [handlePositionUpdate, handleLocationError, enableHighAccuracy]);

  // Auto-start/stop based on user role
  useEffect(() => {
    if (user?.roles?.includes('driver')) {
      startLocationTracking();
    }

    return () => {
      stopLocationTracking();
    };
  }, [user?.role, startLocationTracking, stopLocationTracking]);

  // Handle visibility change for background tracking
  useEffect(() => {
    if (!backgroundTracking) return;

    const handleVisibilityChange = () => {
      if (document.hidden && isTracking) {
        logger.log('[LocationTracking] App backgrounded');
      } else if (!document.hidden && isTracking) {
        logger.log('[LocationTracking] App foregrounded');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [backgroundTracking, isTracking]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      if (wakeLockRef.current) wakeLockRef.current.release();
    };
  }, []);

  return {
    isTracking,
    lastLocation,
    error,
    accuracy,
    batteryOptimized,
    geoFenceEvents,
    startTracking: startLocationTracking,
    stopTracking: stopLocationTracking,
    getCurrentLocation: getCurrentLocationNow
  };
};

// Helper function to calculate distance between two points
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c;
}