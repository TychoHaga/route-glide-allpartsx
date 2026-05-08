import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { logger } from '@/utils/logger';

interface Route {
  id: string;
  name: string;
  description?: string;
  temporary_note?: string;
  is_active: boolean;
  company_id: string;
  assigned_driver_id?: string;
  created_at: string;
  updated_at: string;
}

interface Task {
  id: string;
  route_id: string;
  customer_id?: string;
  company_id: string;
  status: string;
  notes?: string;
  photo_url?: string;
  completed_at?: string;
  duration_minutes?: number;
  assigned_driver_id?: string;
  is_note?: boolean;
  note_text?: string;
  visible_from?: string;
  created_at: string;
  updated_at: string;
}

export const useDriverRoutes = (driverId?: string) => {
  const { user, session } = useSimpleAuth();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const routesSigRef = useRef<string>('');
  const tasksSigRef = useRef<string>('');
  const lastSyncAtRef = useRef<number>(0);

  // Use provided driverId or fallback to current user
  const effectiveDriverId = driverId || user?.id;

  const loadDriverData = useCallback(async (showLoader = false) => {
    if (!effectiveDriverId) {
      setRoutes([]);
      setTasks([]);
      setLoading(false);
      return;
    }

    if (showLoader) {
      setLoading(true);
    }

    try {
      const { data: assignedRouteIds, error: routeIdsError } = await supabase.rpc('get_driver_route_ids', {
        _driver_id: effectiveDriverId,
      });

      if (routeIdsError) {
        throw routeIdsError;
      }

      const routeIds = ((assignedRouteIds as string[] | null) || []).filter(Boolean);

      if (routeIds.length === 0) {
        if (routesSigRef.current !== '__empty__') {
          routesSigRef.current = '__empty__';
          setRoutes([]);
        }
        if (tasksSigRef.current !== '__empty__') {
          tasksSigRef.current = '__empty__';
          setTasks([]);
        }
        lastSyncAtRef.current = Date.now();
        return;
      }

      const { data: driverRoutes, error: routesError } = await supabase
        .from('routes')
        .select('*')
        .in('id', routeIds)
        .eq('is_active', true)
        .order('name');

      if (routesError) {
        throw routesError;
      }

      const newRoutes = driverRoutes || [];
      const routesSig = newRoutes.map(r => `${r.id}:${r.updated_at}:${r.is_active ? 1 : 0}:${r.assigned_driver_id || ''}`).join('|');
      if (routesSig !== routesSigRef.current) {
        routesSigRef.current = routesSig;
        setRoutes(newRoutes);
      }

      const { data: routeTasks, error: tasksError } = await supabase
        .from('tasks')
        .select('*')
        .in('route_id', routeIds)
        .order('created_at');

      if (tasksError) {
        throw tasksError;
      }

      const now = Date.now();
      const visibleTasks = (routeTasks || []).filter(task => {
        if (!task.visible_from) return true;
        return new Date(task.visible_from).getTime() <= now;
      });

      const tasksSig = visibleTasks.map(t => `${t.id}:${t.updated_at}:${t.status}`).join('|');
      if (tasksSig !== tasksSigRef.current) {
        tasksSigRef.current = tasksSig;
        setTasks(visibleTasks);
        logger.log('[useDriverRoutes] Loaded tasks:', visibleTasks.length, 'visible out of', (routeTasks || []).length, 'total');
      }
      lastSyncAtRef.current = Date.now();
    } catch (error) {
      console.error('[useDriverRoutes] Failed loading driver data:', error);
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, [effectiveDriverId]);

  useEffect(() => {
    if (!effectiveDriverId) {
      setRoutes([]);
      setTasks([]);
      setLoading(false);
      return;
    }

    const syncDriverData = async (showLoader = false) => {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token ?? session?.access_token;

      if (accessToken) {
        supabase.realtime.setAuth(accessToken);
      }

      await loadDriverData(showLoader);
    };

    const handleRealtimeChange = () => {
      void loadDriverData();
    };

    const handleWake = () => {
      void syncDriverData();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        handleWake();
      }
    };

    void syncDriverData(true);

    const routesChannel = supabase
      .channel(`driver-routes-${user.company_id}-${effectiveDriverId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'routes' }, handleRealtimeChange)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_driver_assignments', filter: `assigned_driver_id=eq.${effectiveDriverId}` },
        handleRealtimeChange
      )
      .subscribe((status, err) => {
        logger.log('[useDriverRoutes] Routes channel status:', status, err?.message || '');
        if (status === 'SUBSCRIBED') {
          void loadDriverData();
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          void syncDriverData();
        }
      });

    const tasksChannel = supabase
      .channel(`driver-tasks-${user.company_id}-${effectiveDriverId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, handleRealtimeChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_customers' }, handleRealtimeChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_suppliers' }, handleRealtimeChange)
      .subscribe((status, err) => {
        logger.log('[useDriverRoutes] Tasks channel status:', status, err?.message || '');
        if (status === 'SUBSCRIBED') {
          void loadDriverData();
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          void syncDriverData();
        }
      });

    const pollInterval = window.setInterval(() => {
      if (document.hidden || !navigator.onLine) return;
      // Skip if a sync ran recently (realtime / focus already covered it)
      if (Date.now() - lastSyncAtRef.current < 10000) return;
      void loadDriverData();
    }, 30000);

    window.addEventListener('focus', handleWake);
    window.addEventListener('online', handleWake);
    window.addEventListener('pageshow', handleWake);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('online', handleWake);
      window.removeEventListener('pageshow', handleWake);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      supabase.removeChannel(routesChannel);
      supabase.removeChannel(tasksChannel);
    };
  }, [effectiveDriverId, loadDriverData, session?.access_token]);

  const syncData = async () => {
    await loadDriverData();
  };

  return { routes, tasks, loading, syncData };
};
