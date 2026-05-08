import { useState, useEffect, useCallback } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { RouteMetricsCalculator, RoutePerformanceData, RouteKPIs, DriverEfficiencyData } from "@/utils/RouteMetrics";
import { useFeatureSettings } from '@/hooks/useFeatureSettings';

interface RouteEfficiencyData {
  route_id: string;
  route_name: string;
  company_id: string;
  total_tasks: number;
  completed_tasks: number;
  completion_percentage: number;
  avg_task_duration: number;
  active_drivers: number;
}

export const useRouteAnalytics = () => {
  const { user } = useSimpleAuth();
  const { settings: featureSettings } = useFeatureSettings();
  const [performanceData, setPerformanceData] = useState<RoutePerformanceData[]>([]);
  const [kpis, setKpis] = useState<RouteKPIs>({
    totalRoutes: 0,
    averageCompletionRate: 0,
    averageOnTimePercentage: 0,
    averageFuelEfficiency: 0,
    averageCustomerSatisfaction: 0,
    totalDistanceOptimized: 0,
    fuelSaved: 0,
    timeSaved: 0,
    costSaved: 0
  });
  const [driverEfficiency, setDriverEfficiency] = useState<DriverEfficiencyData[]>([]);
  const [routeEfficiency, setRouteEfficiency] = useState<RouteEfficiencyData[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDateRange, setSelectedDateRange] = useState<{
    from: Date;
    to: Date;
  }>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 dagen geleden
    to: new Date()
  });

  // Laad performance data
  const loadPerformanceData = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Combineer data van verschillende tabellen
      const { data: routesData, error: routesError } = await supabase
        .from('routes')
        .select(`
          id,
          name,
          tasks (
            id,
            status,
            completed_at,
            duration_minutes,
            created_at
          ),
          route_performance_history (
            date,
            actual_duration_minutes,
            planned_duration_minutes,
            actual_distance_km,
            planned_distance_km,
            fuel_consumed_liters,
            driver_id,
            profiles!route_performance_history_driver_id_fkey (
              name
            )
          )
        `)
        .eq('company_id', '')
        .gte('route_performance_history.date', selectedDateRange.from.toISOString().split('T')[0])
        .lte('route_performance_history.date', selectedDateRange.to.toISOString().split('T')[0]);

      if (routesError) throw routesError;

      // Transform data voor metrics calculator
      const transformedData: RoutePerformanceData[] = [];
      
      routesData?.forEach(route => {
        route.route_performance_history?.forEach((history: any) => {
          const routeTasks = route.tasks?.filter((task: any) => 
            task.created_at.split('T')[0] === history.date
          ) || [];

          const completedTasks = routeTasks.filter((task: any) => 
            task.status === 'completed'
          ).length;

          transformedData.push({
            routeId: route.id,
            routeName: route.name,
            date: history.date,
            totalTasks: routeTasks.length,
            completedTasks,
            totalDistance: history.actual_distance_km || 0,
            totalDuration: history.actual_duration_minutes || 0,
            plannedDuration: history.planned_duration_minutes || 0,
            onTimePercentage: RouteMetricsCalculator.calculateOnTimePercentage(
              history.actual_duration_minutes || 0,
              history.planned_duration_minutes || 0
            ),
            fuelEfficiency: RouteMetricsCalculator.calculateFuelEfficiency(
              history.actual_distance_km || 0,
              history.fuel_consumed_liters || 0
            ),
            customerSatisfaction: 4.2, // Placeholder - later uit feedback tabel
            driverId: history.driver_id,
            driverName: history.profiles?.name || 'Onbekend'
          });
        });
      });

      setPerformanceData(transformedData);

      // Bereken KPIs met bedrijfsinstellingen
      const calculatedKpis = RouteMetricsCalculator.calculateRouteKPIs(transformedData, {
        fuelPricePerLiter: featureSettings?.fuel_price_per_liter,
        timeCostPerMinute: featureSettings?.time_cost_per_minute,
        fuelSavingPercentage: featureSettings?.fuel_saving_percentage,
      });
      setKpis(calculatedKpis);

      // Bereken driver efficiency
      const driverEff = RouteMetricsCalculator.calculateDriverEfficiency(transformedData);
      setDriverEfficiency(driverEff);

      // Bereken trend data
      const trends = RouteMetricsCalculator.calculateTrendData(transformedData);
      setTrendData(trends);

    } catch (error) {
      console.error('Failed to load performance data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, selectedDateRange, featureSettings]);

  // Real-time updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`analytics-${user.company_id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `company_id=eq.`
      }, () => {
        loadPerformanceData();
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'route_performance_history'
      }, () => {
        loadPerformanceData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, loadPerformanceData]);

  // Laad data bij mount en date range wijziging
  useEffect(() => {
    loadPerformanceData();
  }, [loadPerformanceData]);

  const generateReport = useCallback((period: 'daily' | 'weekly' | 'monthly' = 'weekly') => {
    return RouteMetricsCalculator.generatePerformanceReport(performanceData, period);
  }, [performanceData]);

  const getRouteComparison = useCallback((routeIds: string[]) => {
    const filteredData = performanceData.filter(data => 
      routeIds.includes(data.routeId)
    );
    
    const comparison = routeIds.map(routeId => {
      const routeData = filteredData.filter(data => data.routeId === routeId);
      const routeName = routeData[0]?.routeName || 'Onbekend';
      const kpis = RouteMetricsCalculator.calculateRouteKPIs(routeData);
      
      return {
        routeId,
        routeName,
        ...kpis
      };
    });

    return comparison;
  }, [performanceData]);

  const exportData = useCallback(async (format: 'csv' | 'json' = 'csv') => {
    const report = generateReport();
    
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(report, null, 2)], {
        type: 'application/json'
      });
      return blob;
    } else {
      // CSV export
      const csvHeaders = [
        'Route', 'Datum', 'Taken Totaal', 'Taken Voltooid', 'Voltooiingspercentage',
        'Totale Afstand', 'Totale Tijd', 'Op Tijd %', 'Brandstof Efficiëntie'
      ].join(',');
      
      const csvRows = performanceData.map(data => [
        data.routeName,
        data.date,
        data.totalTasks,
        data.completedTasks,
        RouteMetricsCalculator.calculateCompletionRate(data.completedTasks, data.totalTasks),
        data.totalDistance,
        data.totalDuration,
        data.onTimePercentage,
        data.fuelEfficiency
      ].join(','));
      
      const csvContent = [csvHeaders, ...csvRows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv' });
      return blob;
    }
  }, [performanceData, generateReport]);

  // Fetch route efficiency using secure function
  const fetchRouteEfficiency = useCallback(async () => {
    try {
      // Temporarily disabled until types are updated
      // const { data, error } = await supabase
      //   .rpc('get_route_efficiency_data');

      // if (error) {
      //   console.error('Error fetching route efficiency:', error);
      //   return;
      // }

      // setRouteEfficiency(data || []);
    } catch (error) {
      console.error('Error in fetchRouteEfficiency:', error);
    }
  }, []);

  // Load route efficiency on mount
  useEffect(() => {
    fetchRouteEfficiency();
  }, [fetchRouteEfficiency]);

  return {
    performanceData,
    kpis,
    driverEfficiency,
    routeEfficiency,
    trendData,
    isLoading,
    selectedDateRange,
    setSelectedDateRange,
    loadPerformanceData,
    fetchRouteEfficiency,
    generateReport,
    getRouteComparison,
    exportData
  };
};