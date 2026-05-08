import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { RouteStatus } from './useRouteTracking';
import { logger } from '@/utils/logger';

export const useRouteEtas = (routeId: string, routeStatus: RouteStatus) => {
  const { user } = useSimpleAuth();
  const [taskEtas, setTaskEtas] = useState<Map<string, string>>(new Map());

  // Fetch ETAs from customer_delivery_tracking
  useEffect(() => {
    const fetchEtas = async () => {
      const { data } = await supabase
        .from('customer_delivery_tracking')
        .select('task_id, estimated_arrival')
        .eq('route_id', routeId)
        .not('estimated_arrival', 'is', null)
        .in('status', ['scheduled', 'in_progress', 'delayed']);
      
      if (data) {
        const etaMap = new Map<string, string>();
        data.forEach(d => { if (d.task_id && d.estimated_arrival) etaMap.set(d.task_id, d.estimated_arrival); });
        setTaskEtas(etaMap);
      }
    };
    fetchEtas();

    const channel = supabase
      .channel(`route-etas-${user?.company_id}-${routeId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'customer_delivery_tracking', filter: `route_id=eq.${routeId}` }, () => {
        fetchEtas();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [routeId]);

  // Periodically recalculate ETAs based on driver's live GPS position
  useEffect(() => {
    if (routeStatus !== 'active') return;

    const recalculateEtas = () => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            await supabase.functions.invoke('calculate-route-eta', {
              body: {
                route_id: routeId,
                driver_location: {
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                },
                exclude_completed: true,
              },
            });
          } catch (err) {
            logger.warn('[useRouteEtas] ETA recalculation failed:', err);
          }
        },
        (err) => logger.warn('[useRouteEtas] GPS unavailable for ETA:', err.message),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
      );
    };

    recalculateEtas();
    const interval = setInterval(recalculateEtas, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [routeStatus, routeId]);

  return { taskEtas };
};
