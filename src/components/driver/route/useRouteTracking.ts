import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type RouteStatus = 'inactive' | 'starting' | 'active' | 'stopping';

export const useRouteTracking = (routeId: string, userId?: string) => {
  const [routeStatus, setRouteStatus] = useState<RouteStatus>('inactive');
  const [startCountdown, setStartCountdown] = useState(30);
  const startTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast } = useToast();

  // Check route status on mount
  useEffect(() => {
    const checkRouteStatus = async () => {
      if (!userId) return;

      const { data } = await supabase
        .from('customer_delivery_tracking')
        .select('id, status')
        .eq('route_id', routeId)
        .eq('driver_id', userId)
        .in('status', ['scheduled', 'in_progress', 'delayed'])
        .limit(1);

      if (data && data.length > 0) {
        setRouteStatus('active');
      } else {
        setRouteStatus('inactive');
      }
    };

    checkRouteStatus();
  }, [routeId, userId]);

  const startRouteTracking = async () => {
    if (!userId) return;

    setRouteStatus('starting');

    try {
      const { data, error } = await supabase.functions.invoke('start-route-tracking', {
        body: { route_id: routeId, driver_id: userId }
      });

      if (error) throw error;

      setRouteStatus('active');
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      setStartCountdown(0);
      
      const trackingCount = data?.tracking_records_created || 0;
      if (trackingCount > 0) {
        toast({
          title: "Klant tracking gestart",
          description: `${trackingCount} klanten kunnen nu je locatie volgen`,
        });
      }
    } catch (error: unknown) {
      console.error('Error starting route tracking:', error);
      setRouteStatus('inactive');
      toast({
        title: "Tracking start mislukt",
        description: "Probeer het opnieuw of neem contact op met support",
        variant: "destructive",
      });
    }
  };

  const stopRouteTracking = async () => {
    if (!userId) return;

    try {
      await supabase.functions.invoke('pause-route-tracking', {
        body: { route_id: routeId, driver_id: userId }
      });
      setRouteStatus('inactive');
    } catch (error: unknown) {
      console.error('Error pausing route tracking:', error);
    }
  };

  // Auto-start timer
  useEffect(() => {
    if (routeStatus !== 'inactive') return;

    setStartCountdown(30);
    
    const countdownInterval = setInterval(() => {
      setStartCountdown(prev => Math.max(0, prev - 1));
    }, 1000);

    const startTimer = setTimeout(async () => {
      await startRouteTracking();
    }, 30000);

    return () => {
      clearTimeout(startTimer);
      clearInterval(countdownInterval);
    };
  }, [routeStatus, userId, routeId]);

  // Page Visibility API for auto-stop on background
  useEffect(() => {
    let visibilityTimer: ReturnType<typeof setTimeout> | null = null;
    
    const handleVisibilityChange = () => {
      if (document.hidden && routeStatus === 'active') {
        visibilityTimer = setTimeout(async () => {
          await stopRouteTracking();
        }, 30000);
      } else if (!document.hidden && visibilityTimer) {
        clearTimeout(visibilityTimer);
        visibilityTimer = null;
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (visibilityTimer) clearTimeout(visibilityTimer);
    };
  }, [routeStatus]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      if (startTimerRef.current) clearTimeout(startTimerRef.current);
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, []);

  return {
    routeStatus,
    setRouteStatus,
    startCountdown,
    startRouteTracking,
    stopRouteTracking,
  };
};
