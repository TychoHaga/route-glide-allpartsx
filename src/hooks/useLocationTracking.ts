import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { safeLocalStorage } from '@/utils/browserStorage';
import { logger } from '@/utils/logger';

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  heading?: number;
  speed?: number;
  timestamp: string;
}

interface UseLocationTrackingOptions {
  enableHighAccuracy?: boolean;
  updateInterval?: number;
  routeId?: string;
}

export const useLocationTracking = (options: UseLocationTrackingOptions = {}) => {
  const {
    enableHighAccuracy = true,
    updateInterval = 30000,
    routeId
  } = options;

  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const { settings: featureSettings, loading: settingsLoading } = useFeatureSettings();
  const [isTracking, setIsTracking] = useState(false);
  const [lastLocation, setLastLocation] = useState<LocationData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isActiveRef = useRef(false);
  // Track the specific active location record ID to avoid race conditions
  const activeRecordIdRef = useRef<string | null>(null);
  // Ref-based access to latest values for stable callbacks
  const routeIdRef = useRef(routeId);
  const batteryLevelRef = useRef(batteryLevel);
  const userIdRef = useRef(user?.id);

  // Keep refs in sync
  useEffect(() => { routeIdRef.current = routeId; }, [routeId]);
  useEffect(() => { batteryLevelRef.current = batteryLevel; }, [batteryLevel]);
  useEffect(() => { userIdRef.current = user?.id; }, [user?.id]);

  // Stable saveLocation that reads from refs instead of depending on changing values
  const saveLocation = useCallback(async (location: LocationData) => {
    const userId = userIdRef.current;
    if (!userId) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', userId)
        .single();

      if (!profile?.company_id) {
        logger.warn('No company_id found for user');
        return;
      }

      const currentRouteId = routeIdRef.current;
      const currentBattery = batteryLevelRef.current;
      const existingId = activeRecordIdRef.current;

      if (existingId) {
        // Update the specific known active record
        const { error: updateError } = await supabase
          .from('driver_locations')
          .update({
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
            heading: location.heading,
            speed: location.speed,
            battery_level: currentBattery,
            timestamp: location.timestamp,
            route_id: currentRouteId,
            company_id: profile.company_id,
            is_active: true,
          })
          .eq('id', existingId);

        if (updateError) {
          console.error('Failed to update location:', updateError);
          // Record might have been deleted; clear ref and retry as insert
          activeRecordIdRef.current = null;
          setError('Failed to update location data');
        } else {
          setLastLocation(location);
        }
      } else {
        // No known active record — check DB for one, or insert new
        const { data: existingLocation } = await supabase
          .from('driver_locations')
          .select('id')
          .eq('driver_id', userId)
          .eq('is_active', true)
          .maybeSingle();

        if (existingLocation) {
          activeRecordIdRef.current = existingLocation.id;
          const { error: updateError } = await supabase
            .from('driver_locations')
            .update({
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
              heading: location.heading,
              speed: location.speed,
              battery_level: currentBattery,
              timestamp: location.timestamp,
              route_id: currentRouteId,
              company_id: profile.company_id,
            })
            .eq('id', existingLocation.id);

          if (updateError) {
            console.error('Failed to update location:', updateError);
            setError('Failed to update location data');
          } else {
            setLastLocation(location);
          }
        } else {
          // Insert new record
          const { data: newRecord, error: insertError } = await supabase
            .from('driver_locations')
            .insert({
              driver_id: userId,
              company_id: profile.company_id,
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
              heading: location.heading,
              speed: location.speed,
              battery_level: currentBattery,
              timestamp: location.timestamp,
              route_id: currentRouteId,
              is_active: true,
            })
            .select('id')
            .single();

          if (insertError) {
            console.error('Failed to insert location:', insertError);
            setError('Failed to save location data');
          } else {
            activeRecordIdRef.current = newRecord.id;
            setLastLocation(location);
            logger.log('Location saved successfully, record:', newRecord.id);
          }
        }
      }
    } catch (err) {
      console.error('Error saving location:', err);
      setError('Failed to save location data');
    }
  }, []); // Stable — reads from refs

  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const locationData: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading || undefined,
          speed: position.coords.speed ? position.coords.speed * 3.6 : undefined,
          timestamp: new Date().toISOString(),
        };
        saveLocation(locationData);
        setError(null);
      },
      (err) => {
        console.error('Geolocation error:', err);
        setError(err.message);
      },
      {
        enableHighAccuracy,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, [saveLocation, enableHighAccuracy]);

  const startTracking = useCallback(async () => {
    if (!navigator.geolocation || !userIdRef.current) {
      setError('Geolocation not available or user not logged in');
      return;
    }

    if (isActiveRef.current) {
      logger.log('Tracking already active');
      return;
    }

    // Check permission state
    let permissionState: string | null = null;
    if (navigator.permissions) {
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' });
        permissionState = result.state;
      } catch {
        // permissions API not supported
      }
    }

    if (permissionState === 'denied') {
      logger.log('Location permission denied, not asking again');
      setError('Locatie toestemming is geweigerd. Wijzig dit in je browserinstellingen.');
      return;
    }

    // Only throttle the prompt if permission was never granted before
    const wasGrantedBefore = safeLocalStorage.getItem('locationPermissionGranted') === 'true';
    if (permissionState === 'prompt' && !wasGrantedBefore) {
      const lastPromptDate = safeLocalStorage.getItem('locationPermissionPromptDate');
      const today = new Date().toDateString();
      if (lastPromptDate === today) {
        logger.log('Already prompted for location today, skipping');
        return;
      }
      safeLocalStorage.setItem('locationPermissionPromptDate', today);
    }

    logger.log('Starting location tracking...');
    isActiveRef.current = true;
    setIsTracking(true);
    setError(null);

    // Battery
    if ('getBattery' in navigator) {
      try {
        const battery = await (navigator as any).getBattery();
        const level = Math.round(battery.level * 100);
        setBatteryLevel(level);
        batteryLevelRef.current = level;
        battery.addEventListener('levelchange', () => {
          const newLevel = Math.round(battery.level * 100);
          setBatteryLevel(newLevel);
          batteryLevelRef.current = newLevel;
        });
      } catch {
        logger.log('Battery API not available');
      }
    }

    // Initial location
    getCurrentLocation();

    // Interval-based tracking
    intervalRef.current = setInterval(() => {
      if (isActiveRef.current) {
        getCurrentLocation();
      }
    }, updateInterval);

    // watchPosition for responsive updates
    if (navigator.geolocation.watchPosition) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          if (isActiveRef.current) {
            safeLocalStorage.setItem('locationPermissionGranted', 'true');
            const locationData: LocationData = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              heading: position.coords.heading || undefined,
              speed: position.coords.speed ? position.coords.speed * 3.6 : undefined,
              timestamp: new Date().toISOString(),
            };
            saveLocation(locationData);
          }
        },
        (err) => {
          console.error('Watch position error:', err);
          setError(err.message);
        },
        {
          enableHighAccuracy,
          timeout: 10000,
          maximumAge: 30000,
        }
      );
    }
  }, [getCurrentLocation, updateInterval, enableHighAccuracy, saveLocation]);

  const stopTracking = useCallback(async () => {
    logger.log('Stopping location tracking...');
    isActiveRef.current = false;
    setIsTracking(false);

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    // Deactivate the specific known record to avoid race conditions
    const recordId = activeRecordIdRef.current;
    const userId = userIdRef.current;
    activeRecordIdRef.current = null;

    if (userId) {
      try {
        if (recordId) {
          await supabase
            .from('driver_locations')
            .update({ is_active: false })
            .eq('id', recordId);
        } else {
          // Fallback: deactivate all active records for this driver
          await supabase
            .from('driver_locations')
            .update({ is_active: false })
            .eq('driver_id', userId)
            .eq('is_active', true);
        }
        logger.log('Location tracking deactivated');
      } catch (error) {
        console.error('Failed to deactivate location:', error);
      }
    }
  }, []); // Stable — reads from refs

  // Store functions in refs so the auto-start effect doesn't re-run when they change
  const startTrackingRef = useRef(startTracking);
  const stopTrackingRef = useRef(stopTracking);
  useEffect(() => { startTrackingRef.current = startTracking; }, [startTracking]);
  useEffect(() => { stopTrackingRef.current = stopTracking; }, [stopTracking]);

  // Auto-start tracking for drivers — stable dependency array
  // NOTE: We do NOT stop tracking on effect cleanup. Tracking stays active as long as
  // the app is open so the admin always sees the driver's live location.
  useEffect(() => {
    if (settingsLoading) return;

    const isDriver = user?.roles?.includes('driver');
    const hasUserId = !!user?.id;
    const isLiveLocationEnabled = featureSettings?.live_location_enabled ?? true;

    if (isDriver && hasUserId && !isActiveRef.current && isLiveLocationEnabled) {
      logger.log('[Location Tracking] Starting automatic tracking');
      startTrackingRef.current();
    } else if (isDriver && hasUserId && isActiveRef.current && !isLiveLocationEnabled) {
      logger.log('[Location Tracking] Stopping tracking (disabled by admin)');
      stopTrackingRef.current();
    }
    // No cleanup — keep tracking active while the app is open
  }, [user?.id, user?.role, featureSettings?.live_location_enabled, settingsLoading]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    isTracking,
    lastLocation,
    error,
    batteryLevel,
    startTracking,
    stopTracking,
    getCurrentLocation,
  };
};
