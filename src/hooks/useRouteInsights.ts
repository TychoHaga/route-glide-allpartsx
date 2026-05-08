import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

export interface DriverETAStats {
  driverId: string;
  driverName: string;
  totalStops: number;
  avgDeviationMinutes: number; // signed: + late, - early
  avgAbsDeviationMinutes: number;
  accuracyScore: number; // % within ±10 min
  trend: 'up' | 'down' | 'flat'; // vs prior period
}

export interface OptimizationKPIs {
  kmSaved: number;
  minutesSaved: number;
  orderAdherencePct: number;
  totalRoutes: number;
}

export interface DailySavings {
  date: string;
  kmSaved: number;
  minutesSaved: number;
}

export interface RoutePotential {
  routeId: string;
  routeName: string;
  plannedMinutes: number;
  actualMinutes: number;
  deviationMinutes: number;
}

export interface ETAScatterPoint {
  driverId: string;
  driverName: string;
  predictedMinutes: number; // minutes since route start
  actualMinutes: number;
}

interface UseRouteInsightsParams {
  companyIdOverride?: string;
  daysBack?: number;
}

const ACCURACY_WINDOW_MIN = 10;

export const useRouteInsights = ({ companyIdOverride, daysBack: initialDays = 30 }: UseRouteInsightsParams = {}) => {
  const { user } = useSimpleAuth();
  const [daysBack, setDaysBack] = useState(initialDays);
  const companyId = companyIdOverride ?? user?.company_id;

  const fromDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - daysBack);
    return d.toISOString();
  }, [daysBack]);

  const priorFromDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - daysBack * 2);
    return d.toISOString();
  }, [daysBack]);

  const priorToDate = fromDate;

  const query = useQuery({
    queryKey: ['route-insights', companyId, daysBack],
    enabled: !!companyId,
    staleTime: 30_000,
    queryFn: async () => {
      // Fetch tracking with both estimated and actual arrival
      const { data: tracking, error: trackErr } = await supabase
        .from('customer_delivery_tracking')
        .select('id, driver_id, route_id, estimated_arrival, actual_arrival, created_at')
        .eq('company_id', companyId!)
        .not('actual_arrival', 'is', null)
        .not('estimated_arrival', 'is', null)
        .gte('created_at', priorFromDate);
      if (trackErr) throw trackErr;

      // Driver names
      const driverIds = Array.from(new Set((tracking ?? []).map(t => t.driver_id).filter(Boolean))) as string[];
      const { data: profiles } = driverIds.length
        ? await supabase.from('profiles').select('id, name').in('id', driverIds)
        : { data: [] as { id: string; name: string }[] };
      const nameMap = new Map((profiles ?? []).map(p => [p.id, p.name]));

      // Route performance
      const { data: perf, error: perfErr } = await supabase
        .from('route_performance_history')
        .select('route_id, date, planned_distance_km, actual_distance_km, planned_duration_minutes, actual_duration_minutes')
        .eq('company_id', companyId!)
        .gte('date', new Date(fromDate).toISOString().slice(0, 10));
      if (perfErr) throw perfErr;

      // Routes for naming
      const routeIds = Array.from(new Set((perf ?? []).map(p => p.route_id).filter(Boolean))) as string[];
      const { data: routes } = routeIds.length
        ? await supabase.from('routes').select('id, name').in('id', routeIds)
        : { data: [] as { id: string; name: string }[] };
      const routeNameMap = new Map((routes ?? []).map(r => [r.id, r.name]));

      return { tracking: tracking ?? [], nameMap, perf: perf ?? [], routeNameMap };
    },
  });

  const data = query.data;

  const driverStats: DriverETAStats[] = useMemo(() => {
    if (!data) return [];
    const cutoff = new Date(fromDate).getTime();
    const currentByDriver = new Map<string, number[]>();
    const priorByDriver = new Map<string, number[]>();

    for (const t of data.tracking) {
      if (!t.driver_id || !t.estimated_arrival || !t.actual_arrival) continue;
      const est = new Date(t.estimated_arrival).getTime();
      const act = new Date(t.actual_arrival).getTime();
      const deviationMin = (act - est) / 60000;
      const created = new Date(t.created_at).getTime();
      const bucket = created >= cutoff ? currentByDriver : priorByDriver;
      if (!bucket.has(t.driver_id)) bucket.set(t.driver_id, []);
      bucket.get(t.driver_id)!.push(deviationMin);
    }

    const stats: DriverETAStats[] = [];
    for (const [driverId, devs] of currentByDriver.entries()) {
      const total = devs.length;
      const avg = devs.reduce((s, v) => s + v, 0) / total;
      const avgAbs = devs.reduce((s, v) => s + Math.abs(v), 0) / total;
      const accurate = devs.filter(v => Math.abs(v) <= ACCURACY_WINDOW_MIN).length;
      const accuracy = (accurate / total) * 100;

      const prior = priorByDriver.get(driverId);
      let trend: 'up' | 'down' | 'flat' = 'flat';
      if (prior && prior.length >= 3) {
        const priorAccurate = prior.filter(v => Math.abs(v) <= ACCURACY_WINDOW_MIN).length;
        const priorAcc = (priorAccurate / prior.length) * 100;
        const diff = accuracy - priorAcc;
        trend = diff > 5 ? 'up' : diff < -5 ? 'down' : 'flat';
      }

      stats.push({
        driverId,
        driverName: data.nameMap.get(driverId) ?? 'Onbekend',
        totalStops: total,
        avgDeviationMinutes: avg,
        avgAbsDeviationMinutes: avgAbs,
        accuracyScore: accuracy,
        trend,
      });
    }
    return stats.sort((a, b) => b.accuracyScore - a.accuracyScore);
  }, [data, fromDate]);

  const optimizationKPIs: OptimizationKPIs = useMemo(() => {
    if (!data) return { kmSaved: 0, minutesSaved: 0, orderAdherencePct: 0, totalRoutes: 0 };
    let kmSaved = 0;
    let minutesSaved = 0;
    let count = 0;
    for (const p of data.perf) {
      if (p.planned_distance_km != null && p.actual_distance_km != null) {
        kmSaved += Number(p.planned_distance_km) - Number(p.actual_distance_km);
      }
      if (p.planned_duration_minutes != null && p.actual_duration_minutes != null) {
        minutesSaved += Number(p.planned_duration_minutes) - Number(p.actual_duration_minutes);
      }
      count += 1;
    }
    // Order adherence proxy: % of perf entries where actual ≤ planned duration
    const adhered = data.perf.filter(p =>
      p.planned_duration_minutes != null &&
      p.actual_duration_minutes != null &&
      Number(p.actual_duration_minutes) <= Number(p.planned_duration_minutes) * 1.1
    ).length;
    const adherence = count > 0 ? (adhered / count) * 100 : 0;
    return { kmSaved, minutesSaved, orderAdherencePct: adherence, totalRoutes: count };
  }, [data]);

  const dailySavings: DailySavings[] = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { km: number; min: number }>();
    for (const p of data.perf) {
      const key = p.date;
      if (!map.has(key)) map.set(key, { km: 0, min: 0 });
      const acc = map.get(key)!;
      if (p.planned_distance_km != null && p.actual_distance_km != null) {
        acc.km += Number(p.planned_distance_km) - Number(p.actual_distance_km);
      }
      if (p.planned_duration_minutes != null && p.actual_duration_minutes != null) {
        acc.min += Number(p.planned_duration_minutes) - Number(p.actual_duration_minutes);
      }
    }
    return Array.from(map.entries())
      .map(([date, v]) => ({ date, kmSaved: v.km, minutesSaved: v.min }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const topPotentialRoutes: RoutePotential[] = useMemo(() => {
    if (!data) return [];
    const byRoute = new Map<string, { planned: number; actual: number }>();
    for (const p of data.perf) {
      if (p.planned_duration_minutes == null || p.actual_duration_minutes == null) continue;
      if (!byRoute.has(p.route_id)) byRoute.set(p.route_id, { planned: 0, actual: 0 });
      const acc = byRoute.get(p.route_id)!;
      acc.planned += Number(p.planned_duration_minutes);
      acc.actual += Number(p.actual_duration_minutes);
    }
    const arr: RoutePotential[] = Array.from(byRoute.entries()).map(([routeId, v]) => ({
      routeId,
      routeName: data.routeNameMap.get(routeId) ?? 'Onbekende route',
      plannedMinutes: v.planned,
      actualMinutes: v.actual,
      deviationMinutes: v.actual - v.planned,
    }));
    return arr.sort((a, b) => b.deviationMinutes - a.deviationMinutes).slice(0, 5);
  }, [data]);

  const scatterPoints: ETAScatterPoint[] = useMemo(() => {
    if (!data) return [];
    const cutoff = new Date(fromDate).getTime();
    // Group by route to compute "minutes since route start" using earliest estimated arrival
    const routeStart = new Map<string, number>();
    for (const t of data.tracking) {
      if (!t.estimated_arrival || !t.route_id) continue;
      const created = new Date(t.created_at).getTime();
      if (created < cutoff) continue;
      const est = new Date(t.estimated_arrival).getTime();
      const cur = routeStart.get(t.route_id);
      if (cur == null || est < cur) routeStart.set(t.route_id, est);
    }
    const points: ETAScatterPoint[] = [];
    for (const t of data.tracking) {
      if (!t.driver_id || !t.estimated_arrival || !t.actual_arrival || !t.route_id) continue;
      const created = new Date(t.created_at).getTime();
      if (created < cutoff) continue;
      const start = routeStart.get(t.route_id);
      if (start == null) continue;
      const predicted = (new Date(t.estimated_arrival).getTime() - start) / 60000;
      const actual = (new Date(t.actual_arrival).getTime() - start) / 60000;
      if (predicted < 0 || actual < 0 || predicted > 720 || actual > 720) continue;
      points.push({
        driverId: t.driver_id,
        driverName: data.nameMap.get(t.driver_id) ?? 'Onbekend',
        predictedMinutes: predicted,
        actualMinutes: actual,
      });
    }
    return points;
  }, [data, fromDate]);

  return {
    isLoading: query.isLoading,
    error: query.error,
    daysBack,
    setDaysBack,
    driverStats,
    optimizationKPIs,
    dailySavings,
    topPotentialRoutes,
    scatterPoints,
    hasData: (data?.tracking.length ?? 0) > 0 || (data?.perf.length ?? 0) > 0,
  };
};
