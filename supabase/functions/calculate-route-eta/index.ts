import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Default stop time in minutes
const DEFAULT_STOP_TIME_MINUTES = 3;

// Mapbox configuration
const MAPBOX_TOKEN = Deno.env.get('MAPBOX_TOKEN');

interface Coordinates {
  lat: number;
  lng: number;
}

interface CustomerTask {
  id: string;
  task_id: string;
  customer_id: string;
  customer_name: string;
  customer_address: string;
  stops_remaining: number;
}

interface RouteInfo {
  distance: number; // in kilometers
  duration: number; // in minutes
}

interface LearnedStopTime {
  entity_id: string;
  avg_minutes: number;
  visit_count: number;
}

/**
 * Check geocoding cache in Supabase
 */
async function getCachedGeocode(supabase: any, address: string): Promise<Coordinates | null> {
  try {
    const { data } = await supabase
      .from('geocoding_cache')
      .select('latitude, longitude')
      .eq('address', address)
      .maybeSingle();
    
    if (data) {
      return { lat: data.latitude, lng: data.longitude };
    }
  } catch (error) {
    console.warn('Cache lookup failed:', error);
  }
  return null;
}

/**
 * Save geocoding result to cache
 */
async function cacheGeocode(supabase: any, address: string, coords: Coordinates): Promise<void> {
  try {
    await supabase.from('geocoding_cache').upsert({
      address,
      latitude: coords.lat,
      longitude: coords.lng,
      updated_at: new Date().toISOString()
    }, { onConflict: 'address' });
  } catch (error) {
    console.warn('Failed to cache geocode:', error);
  }
}

/**
 * Geocode an address using Mapbox API
 */
async function geocodeAddress(supabase: any, address: string): Promise<Coordinates | null> {
  // Check cache first
  const cached = await getCachedGeocode(supabase, address);
  if (cached) {
    console.log(`[Geocode] Cache hit: ${address}`);
    return cached;
  }

  if (!MAPBOX_TOKEN) {
    console.warn('[Geocode] No Mapbox token available');
    return null;
  }

  try {
    const encodedAddress = encodeURIComponent(address);
    const response = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedAddress}.json?access_token=${MAPBOX_TOKEN}&limit=1&country=nl,be,de`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      const coords = { lat, lng };
      
      // Cache the result
      await cacheGeocode(supabase, address, coords);
      console.log(`[Geocode] Success: ${address}`);
      
      return coords;
    }

    console.warn(`[Geocode] No results: ${address}`);
    return null;
  } catch (error) {
    console.error(`[Geocode] Error for ${address}:`, error);
    return null;
  }
}

/**
 * Get driving route info between two points using Mapbox Directions API
 */
async function getRouteInfo(from: Coordinates, to: Coordinates): Promise<RouteInfo | null> {
  if (!MAPBOX_TOKEN) {
    return null;
  }

  try {
    const response = await fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${from.lng},${from.lat};${to.lng},${to.lat}?access_token=${MAPBOX_TOKEN}&overview=false`
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      return {
        distance: route.distance / 1000, // meters to km
        duration: route.duration / 60 // seconds to minutes
      };
    }

    return null;
  } catch (error) {
    console.error('[Directions] Error:', error);
    return null;
  }
}

/**
 * Get learned stop times from visit history
 */
async function getLearnedStopTimes(
  supabase: any, 
  customerIds: string[]
): Promise<Map<string, LearnedStopTime>> {
  const stopTimes = new Map<string, LearnedStopTime>();
  
  if (customerIds.length === 0) return stopTimes;

  try {
    const lookbackDays = 90;
    const lookbackDate = new Date();
    lookbackDate.setDate(lookbackDate.getDate() - lookbackDays);

    const { data } = await supabase
      .from('customer_visit_history')
      .select('customer_id, actual_time_minutes')
      .in('customer_id', customerIds)
      .not('actual_time_minutes', 'is', null)
      .gte('visit_date', lookbackDate.toISOString().split('T')[0]);

    if (data && data.length > 0) {
      // Group by customer
      const grouped = new Map<string, number[]>();
      for (const visit of data) {
        if (!grouped.has(visit.customer_id)) {
          grouped.set(visit.customer_id, []);
        }
        grouped.get(visit.customer_id)!.push(visit.actual_time_minutes);
      }

      // Calculate averages
      for (const [customerId, times] of grouped.entries()) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        stopTimes.set(customerId, {
          entity_id: customerId,
          avg_minutes: Math.round(avg * 10) / 10,
          visit_count: times.length
        });
      }
    }
  } catch (error) {
    console.error('Error fetching learned stop times:', error);
  }

  return stopTimes;
}

/**
 * Calculate Haversine distance as fallback
 */
function calculateHaversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/**
 * Estimate travel time from distance (fallback when Mapbox unavailable)
 * Assumes average speed of 30 km/h for urban delivery
 */
function estimateTravelTime(distanceKm: number): number {
  const avgSpeedKmh = 30;
  return (distanceKm / avgSpeedKmh) * 60; // minutes
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { 
      route_id, 
      driver_location,
      customer_tasks,
      exclude_completed = false 
    } = await req.json();

    console.log('[calculate-route-eta] Starting calculation for route:', route_id);

    if (!route_id) {
      return new Response(
        JSON.stringify({ error: 'route_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get current tracking records if customer_tasks not provided
    let tasks: CustomerTask[] = [];
    
    if (customer_tasks && customer_tasks.length > 0) {
      tasks = customer_tasks;
    } else {
      // Fetch active tracking records
      const { data: trackingData, error: trackingError } = await supabase
        .from('customer_delivery_tracking')
        .select(`
          id,
          task_id,
          customer_id,
          stops_remaining,
          customers (
            name,
            address
          )
        `)
        .eq('route_id', route_id)
        .in('status', exclude_completed 
          ? ['scheduled', 'in_progress', 'delayed'] 
          : ['scheduled', 'in_progress', 'delayed', 'completed']
        )
        .order('stops_remaining', { ascending: true });

      if (trackingError) {
        console.error('Error fetching tracking records:', trackingError);
        throw trackingError;
      }

      tasks = (trackingData || []).map(t => ({
        id: t.id,
        task_id: t.task_id,
        customer_id: t.customer_id,
        customer_name: (t.customers as any)?.name || 'Unknown',
        customer_address: (t.customers as any)?.address || '',
        stops_remaining: t.stops_remaining || 0
      }));
    }

    if (tasks.length === 0) {
      console.log('[calculate-route-eta] No tasks to calculate ETA for');
      return new Response(
        JSON.stringify({ success: true, message: 'No tasks to calculate', etas: [] }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[calculate-route-eta] Calculating ETA for ${tasks.length} customers`);

    // Get learned stop times
    const customerIds = tasks.map(t => t.customer_id);
    const learnedStopTimes = await getLearnedStopTimes(supabase, customerIds);
    console.log(`[calculate-route-eta] Found learned stop times for ${learnedStopTimes.size} customers`);

    // Geocode all customer addresses
    const customerCoords = new Map<string, Coordinates>();
    
    for (const task of tasks) {
      if (task.customer_address) {
        const coords = await geocodeAddress(supabase, task.customer_address);
        if (coords) {
          customerCoords.set(task.customer_id, coords);
        }
      }
    }

    console.log(`[calculate-route-eta] Geocoded ${customerCoords.size}/${tasks.length} addresses`);

    // Determine starting position
    let currentPosition: Coordinates | null = null;
    
    if (driver_location?.latitude && driver_location?.longitude) {
      currentPosition = {
        lat: driver_location.latitude,
        lng: driver_location.longitude
      };
      console.log('[calculate-route-eta] Using driver location as starting point');
    } else {
      // Try to get company depot as fallback
      const { data: route } = await supabase
        .from('routes')
        .select('company_id, companies(address)')
        .eq('id', route_id)
        .single();
      
      if (route?.companies?.address) {
        const depotCoords = await geocodeAddress(supabase, route.companies.address);
        if (depotCoords) {
          currentPosition = depotCoords;
          console.log('[calculate-route-eta] Using company depot as starting point');
        }
      }
    }

    // Calculate ETAs
    const now = new Date();
    let cumulativeTime = 0; // in minutes
    const etas: Array<{
      tracking_id: string;
      customer_id: string;
      estimated_arrival: string;
      travel_minutes: number;
      stop_minutes: number;
      method: 'mapbox' | 'haversine' | 'fallback';
    }> = [];

    // Sort tasks by stops_remaining
    const sortedTasks = [...tasks].sort((a, b) => 
      (b.stops_remaining || 0) - (a.stops_remaining || 0)
    );

    for (let i = 0; i < sortedTasks.length; i++) {
      const task = sortedTasks[i];
      const customerCoord = customerCoords.get(task.customer_id);
      
      let travelMinutes = DEFAULT_STOP_TIME_MINUTES; // default travel time
      let method: 'mapbox' | 'haversine' | 'fallback' = 'fallback';

      if (currentPosition && customerCoord) {
        // Try Mapbox Directions
        const routeInfo = await getRouteInfo(currentPosition, customerCoord);
        
        if (routeInfo) {
          travelMinutes = routeInfo.duration;
          method = 'mapbox';
        } else {
          // Fallback to Haversine
          const distance = calculateHaversineDistance(
            currentPosition.lat, currentPosition.lng,
            customerCoord.lat, customerCoord.lng
          );
          travelMinutes = estimateTravelTime(distance);
          method = 'haversine';
        }
      }

      // Get stop time (learned or default)
      const learnedTime = learnedStopTimes.get(task.customer_id);
      const stopMinutes = learnedTime?.avg_minutes || DEFAULT_STOP_TIME_MINUTES;

      // Add travel time to cumulative
      cumulativeTime += travelMinutes;

      // Calculate ETA
      const eta = new Date(now.getTime() + cumulativeTime * 60000);

      etas.push({
        tracking_id: task.id,
        customer_id: task.customer_id,
        estimated_arrival: eta.toISOString(),
        travel_minutes: Math.round(travelMinutes * 10) / 10,
        stop_minutes: stopMinutes,
        method
      });

      // Add stop time for next iteration
      cumulativeTime += stopMinutes;

      // Update current position for next customer
      if (customerCoord) {
        currentPosition = customerCoord;
      }
    }

    // Update tracking records with calculated ETAs
    for (const eta of etas) {
      const { error: updateError } = await supabase
        .from('customer_delivery_tracking')
        .update({
          estimated_arrival: eta.estimated_arrival,
          updated_at: new Date().toISOString()
        })
        .eq('id', eta.tracking_id);

      if (updateError) {
        console.error(`Error updating tracking ${eta.tracking_id}:`, updateError);
      }
    }

    console.log(`[calculate-route-eta] Updated ${etas.length} ETAs`);

    // Calculate totals
    const totalTravelMinutes = etas.reduce((sum, e) => sum + e.travel_minutes, 0);
    const totalStopMinutes = etas.reduce((sum, e) => sum + e.stop_minutes, 0);
    const mapboxHits = etas.filter(e => e.method === 'mapbox').length;

    return new Response(
      JSON.stringify({
        success: true,
        etas,
        summary: {
          total_customers: etas.length,
          total_travel_minutes: Math.round(totalTravelMinutes),
          total_stop_minutes: Math.round(totalStopMinutes),
          total_time_minutes: Math.round(totalTravelMinutes + totalStopMinutes),
          mapbox_calculations: mapboxHits,
          fallback_calculations: etas.length - mapboxHits
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[calculate-route-eta] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
