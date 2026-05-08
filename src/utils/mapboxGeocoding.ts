import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

// Get Mapbox token from environment
const getMapboxToken = (): string | null => {
  return import.meta.env.VITE_MAPBOX_TOKEN || null;
};

interface GeocodingResult {
  lat: number;
  lng: number;
  address?: string;
}

interface RouteInfo {
  distance: number; // in kilometers
  duration: number; // in minutes
}

/**
 * Geocode an address using Mapbox Geocoding API with caching
 */
export const geocodeAddressMapbox = async (address: string): Promise<GeocodingResult | null> => {
  const token = getMapboxToken();
  if (!token) {
    logger.warn('[Mapbox] No token available');
    return null;
  }

  // Check cache first
  try {
    const { data: cached } = await supabase
      .from('geocoding_cache')
      .select('latitude, longitude')
      .eq('address', address)
      .maybeSingle();
    
    if (cached) {
      logger.log('[Mapbox] Cache hit for address:', address);
      return { lat: cached.latitude, lng: cached.longitude };
    }
  } catch (error) {
    logger.warn('[Mapbox] Cache lookup failed:', error);
  }

  // Geocode with Mapbox
  try {
    const encodedAddress = encodeURIComponent(address);
    const response = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedAddress}.json?access_token=${token}&limit=1&country=nl,be,de`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      const result = { lat, lng, address: data.features[0].place_name };

      // Cache the result
      try {
        await supabase.from('geocoding_cache').upsert({
          address,
          latitude: lat,
          longitude: lng,
          updated_at: new Date().toISOString()
        }, { onConflict: 'address' });
        logger.log('[Mapbox] Cached geocoding result for:', address);
      } catch (err) {
        logger.warn('[Mapbox] Failed to cache:', err);
      }

      return result;
    }

    logger.warn('[Mapbox] No results for address:', address);
    return null;
  } catch (error) {
    console.error('[Mapbox] Geocoding error:', error);
    return null;
  }
};

/**
 * Get driving route between two points using Mapbox Directions API
 */
export const getRouteInfo = async (
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<RouteInfo | null> => {
  const token = getMapboxToken();
  if (!token) {
    logger.warn('[Mapbox] No token available');
    return null;
  }

  try {
    const response = await fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${from.lng},${from.lat};${to.lng},${to.lat}?access_token=${token}&overview=false`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      return {
        distance: route.distance / 1000, // Convert meters to km
        duration: route.duration / 60 // Convert seconds to minutes
      };
    }

    return null;
  } catch (error) {
    console.error('[Mapbox] Directions error:', error);
    return null;
  }
};

/**
 * Get optimized route order using Mapbox Optimization API
 * Supports up to 12 waypoints
 */
export const getOptimizedRoute = async (
  depot: { lat: number; lng: number },
  waypoints: Array<{ id: string; lat: number; lng: number; importance?: number }>
): Promise<{ orderedIds: string[]; totalDistance: number; totalDuration: number } | null> => {
  const token = getMapboxToken();
  if (!token) {
    logger.warn('[Mapbox] No token available');
    return null;
  }

  if (waypoints.length === 0) {
    return { orderedIds: [], totalDistance: 0, totalDuration: 0 };
  }

  // Mapbox Optimization API supports up to 12 waypoints
  // For larger routes, we'll use a greedy approach with real distances
  if (waypoints.length > 11) {
    return await getOptimizedRouteGreedy(depot, waypoints);
  }

  try {
    // Build coordinates string: depot + waypoints + depot (round trip)
    const coords = [
      `${depot.lng},${depot.lat}`,
      ...waypoints.map(w => `${w.lng},${w.lat}`),
      `${depot.lng},${depot.lat}`
    ].join(';');

    const response = await fetch(
      `https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${coords}?access_token=${token}&roundtrip=false&source=first&destination=last`
    );

    if (!response.ok) {
      // Fallback to greedy if optimization fails
      logger.warn('[Mapbox] Optimization API failed, using greedy fallback');
      return await getOptimizedRouteGreedy(depot, waypoints);
    }

    const data = await response.json();

    if (data.trips && data.trips.length > 0) {
      const trip = data.trips[0];
      
      // Extract the optimized order from waypoint_index
      // Skip first (depot) and last (depot) indices
      const orderedIndices = trip.waypoints
        .slice(1, -1)
        .map((wp: any) => wp.waypoint_index - 1); // -1 because depot is index 0
      
      const orderedIds = orderedIndices.map((idx: number) => waypoints[idx].id);

      return {
        orderedIds,
        totalDistance: trip.distance / 1000, // meters to km
        totalDuration: trip.duration / 60 // seconds to minutes
      };
    }

    return await getOptimizedRouteGreedy(depot, waypoints);
  } catch (error) {
    console.error('[Mapbox] Optimization error:', error);
    return await getOptimizedRouteGreedy(depot, waypoints);
  }
};

/**
 * Greedy nearest-neighbor optimization with real driving distances
 * Used as fallback or for routes with more than 12 waypoints
 */
async function getOptimizedRouteGreedy(
  depot: { lat: number; lng: number },
  waypoints: Array<{ id: string; lat: number; lng: number; importance?: number }>
): Promise<{ orderedIds: string[]; totalDistance: number; totalDuration: number }> {
  const orderedIds: string[] = [];
  const remaining = [...waypoints];
  let currentPosition = depot;
  let totalDistance = 0;
  let totalDuration = 0;

  while (remaining.length > 0) {
    // Calculate real driving distances to all remaining waypoints
    const distancePromises = remaining.map(async (wp) => {
      const routeInfo = await getRouteInfo(currentPosition, { lat: wp.lat, lng: wp.lng });
      return {
        waypoint: wp,
        distance: routeInfo?.distance ?? Infinity,
        duration: routeInfo?.duration ?? 0
      };
    });

    const distances = await Promise.all(distancePromises);

    // Find best next stop considering distance and importance
    const maxDistance = Math.max(...distances.map(d => d.distance));
    
    const scored = distances.map(d => {
      const importance = (d.waypoint.importance ?? 50) / 100;
      const proximity = maxDistance > 0 ? 1 - (d.distance / maxDistance) : 0;
      // 30% importance, 70% proximity
      const score = (importance * 0.3) + (proximity * 0.7);
      return { ...d, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const next = scored[0];

    orderedIds.push(next.waypoint.id);
    totalDistance += next.distance;
    totalDuration += next.duration;
    currentPosition = { lat: next.waypoint.lat, lng: next.waypoint.lng };
    
    const idx = remaining.findIndex(w => w.id === next.waypoint.id);
    remaining.splice(idx, 1);
  }

  return { orderedIds, totalDistance, totalDuration };
}

/**
 * Calculate straight-line distance (Haversine) as fallback
 */
export const calculateHaversineDistance = (
  lat1: number, 
  lng1: number, 
  lat2: number, 
  lng2: number
): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};
