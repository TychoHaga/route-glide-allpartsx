import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEFAULT_STOP_TIME_MINUTES = 3;
const DELAY_THRESHOLD_MINUTES = 15;
const MAPBOX_TOKEN = Deno.env.get('MAPBOX_TOKEN');

interface Coords { lat: number; lng: number; }

function haversineKm(a: Coords, b: Coords): number {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const x = Math.sin(dLat/2) ** 2 + Math.cos(a.lat * Math.PI/180) * Math.cos(b.lat * Math.PI/180) * Math.sin(dLng/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}

async function getCachedGeocode(supabase: any, address: string): Promise<Coords | null> {
  const { data } = await supabase.from('geocoding_cache').select('latitude, longitude').eq('address', address).maybeSingle();
  return data ? { lat: data.latitude, lng: data.longitude } : null;
}

async function geocode(supabase: any, address: string): Promise<Coords | null> {
  if (!address) return null;
  const cached = await getCachedGeocode(supabase, address);
  if (cached) return cached;
  if (!MAPBOX_TOKEN) return null;
  try {
    const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${MAPBOX_TOKEN}&limit=1`);
    const j = await res.json();
    if (j.features?.[0]) {
      const [lng, lat] = j.features[0].center;
      const coords = { lat, lng };
      await supabase.from('geocoding_cache').upsert({ address, latitude: lat, longitude: lng, updated_at: new Date().toISOString() }, { onConflict: 'address' });
      return coords;
    }
  } catch (e) { console.warn('geocode failed', e); }
  return null;
}

async function mapboxRouteMinutes(from: Coords, to: Coords): Promise<number | null> {
  if (!MAPBOX_TOKEN) return null;
  try {
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${from.lng},${from.lat};${to.lng},${to.lat}?access_token=${MAPBOX_TOKEN}&overview=false`;
    const res = await fetch(url);
    const j = await res.json();
    const dur = j.routes?.[0]?.duration;
    return typeof dur === 'number' ? dur / 60 : null;
  } catch { return null; }
}

async function getLearnedStopTimes(supabase: any, customerIds: string[]): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  if (!customerIds.length) return m;
  try {
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { data } = await supabase
      .from('customer_visit_history')
      .select('customer_id, actual_time_minutes')
      .in('customer_id', customerIds)
      .not('actual_time_minutes', 'is', null)
      .gte('created_at', since);
    const grouped = new Map<string, number[]>();
    (data || []).forEach((r: any) => {
      if (!r.customer_id || !r.actual_time_minutes) return;
      const arr = grouped.get(r.customer_id) || [];
      arr.push(Number(r.actual_time_minutes));
      grouped.set(r.customer_id, arr);
    });
    grouped.forEach((vals, id) => {
      if (vals.length >= 3) {
        // Use median to be robust against outliers (lunch breaks, long stops).
        const sorted = [...vals].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        m.set(id, Math.max(1, Math.min(median, 8)));
      }
    });
  } catch (e) { console.warn('learned stop times', e); }
  return m;
}

async function processRoute(supabase: any, routeId: string) {
  const { data: tracking } = await supabase
    .from('customer_delivery_tracking')
    .select('id, customer_id, task_id, status, current_driver_location, customers(name, address), tasks!fk_customer_delivery_tracking_task(created_at, status)')
    .eq('route_id', routeId)
    .neq('status', 'completed');

  if (!tracking || tracking.length === 0) return { routeId, skipped: 'no active tracking' };

  let driverLoc: Coords | null = null;
  let latestTs = 0;
  for (const t of tracking) {
    const loc = t.current_driver_location;
    if (loc?.latitude && loc?.longitude) {
      const ts = loc.timestamp ? new Date(loc.timestamp).getTime() : 0;
      if (ts >= latestTs) { latestTs = ts; driverLoc = { lat: loc.latitude, lng: loc.longitude }; }
    }
  }
  if (!driverLoc) return { routeId, skipped: 'no driver location' };

  // Initial filter: keep tracking entries that have a task
  const candidates = tracking.filter((t: any) => t.tasks?.created_at);
  if (candidates.length === 0) return { routeId, skipped: 'no ordered tasks' };

  // Geocode all candidate addresses
  const coords = new Map<string, Coords>();
  for (const t of candidates) {
    const addr = (t.customers as any)?.address;
    if (addr) {
      const c = await geocode(supabase, addr);
      if (c) coords.set(t.id, c);
    }
  }

  // Build the visiting order by greedy nearest-neighbor starting from driver position.
  // This reflects what the driver is actually doing, not a stale learned order.
  const remaining = [...candidates];
  const ordered: any[] = [];
  let probe: Coords = driverLoc;
  while (remaining.length > 0) {
    let bestI = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const c = coords.get(remaining[i].id);
      const d = c ? haversineKm(probe, c) : Infinity;
      if (d < bestD) { bestD = d; bestI = i; }
    }
    const next = remaining.splice(bestI, 1)[0];
    ordered.push(next);
    const nc = coords.get(next.id);
    if (nc) probe = nc;
  }

  // currentIdx = the first stop in the ordered list (the one the driver is closest to)
  const currentIdx = 0;

  // (coords already populated above)

  const customerIds = ordered.map((t: any) => t.customer_id).filter(Boolean);
  const learned = await getLearnedStopTimes(supabase, customerIds);

  const { data: routeOrder } = await supabase
    .from('driver_route_order')
    .select('scheduled_time')
    .eq('route_id', routeId)
    .not('scheduled_time', 'is', null)
    .order('scheduled_time', { ascending: true })
    .limit(1);
  const scheduledStart = routeOrder?.[0]?.scheduled_time ? new Date(routeOrder[0].scheduled_time) : null;

  const now = new Date();
  let pos = driverLoc;
  let cumulativeMin = 0;
  const updates: Array<{ id: string; stops_remaining: number; estimated_arrival: string | null; status: string }> = [];

  // Stops already passed (driver is past them in the route order, but task not completed)
  for (let i = 0; i < currentIdx; i++) {
    const t: any = ordered[i];
    updates.push({
      id: t.id,
      stops_remaining: 0,
      estimated_arrival: now.toISOString(),
      status: 'in_progress',
    });
  }

  for (let i = currentIdx; i < ordered.length; i++) {
    const t: any = ordered[i];
    const c = coords.get(t.id);
    let travel = i === currentIdx ? 0 : DEFAULT_STOP_TIME_MINUTES;
    if (i > currentIdx && c && pos) {
      const mb = await mapboxRouteMinutes(pos, c);
      if (mb !== null) {
        travel = mb;
      } else {
        // Fallback: realistic average speed depending on distance.
        const km = haversineKm(pos, c);
        const avgKmh = km < 3 ? 30 : km < 8 ? 45 : 65;
        // Add 30% factor for non-straight roads
        travel = (km * 1.3 / avgKmh) * 60;
      }
      // Sanity clamp: 1 min ≤ travel ≤ 45 min between any two stops
      travel = Math.max(1, Math.min(travel, 45));
    }
    cumulativeMin += travel;
    const eta = new Date(now.getTime() + cumulativeMin * 60000);
    const stopsRemaining = i - currentIdx;

    let status = 'scheduled';
    if (i === currentIdx) status = 'in_progress';
    if (scheduledStart) {
      const expectedAtThisPoint = new Date(scheduledStart.getTime() + cumulativeMin * 60000);
      if (eta.getTime() > expectedAtThisPoint.getTime() + DELAY_THRESHOLD_MINUTES * 60000) {
        status = 'delayed';
      }
    }

    updates.push({
      id: t.id,
      stops_remaining: stopsRemaining,
      estimated_arrival: eta.toISOString(),
      status,
    });

    cumulativeMin += learned.get(t.customer_id) ?? DEFAULT_STOP_TIME_MINUTES;
    if (c) pos = c;
  }

  for (const u of updates) {
    await supabase
      .from('customer_delivery_tracking')
      .update({
        stops_remaining: u.stops_remaining,
        estimated_arrival: u.estimated_arrival,
        status: u.status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', u.id);
  }

  return { routeId, updated: updates.length, currentStop: currentIdx };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    let routeIds: string[] = [];

    try {
      const body = await req.json();
      if (body?.route_id) routeIds = [body.route_id];
    } catch { }

    if (routeIds.length === 0) {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { data } = await supabase
        .from('customer_delivery_tracking')
        .select('route_id')
        .neq('status', 'completed')
        .gte('created_at', since.toISOString());
      routeIds = [...new Set((data || []).map((r: any) => r.route_id).filter(Boolean))] as string[];
    }

    const results = [];
    for (const rid of routeIds) {
      try {
        results.push(await processRoute(supabase, rid));
      } catch (e: any) {
        console.error('route error', rid, e);
        results.push({ routeId: rid, error: e.message });
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    console.error('recalculate-customer-eta error', e);
    return new Response(JSON.stringify({ success: false, error: e.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
