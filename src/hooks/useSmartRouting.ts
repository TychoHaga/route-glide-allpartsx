import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/utils/logger';

interface OptimizationRequest {
  routeId: string;
  algorithm?: 'genetic' | 'greedy' | 'hybrid';
  constraints?: {
    maxDuration?: number;
    priorityCustomers?: string[];
    timeWindows?: { customerId: string; start: string; end: string }[];
    vehicleCapacity?: number;
  };
  weatherData?: {
    temperature: number;
    precipitation: number;
    windSpeed: number;
  };
}

interface Customer {
  id: string;
  name: string;
  address: string;
  importance_score: number;
  coordinates?: { lat: number; lng: number };
  estimatedServiceTime: number;
}

interface OptimizationResult {
  optimizedOrder: Customer[];
  estimatedSavings: {
    timeSavedMinutes: number;
    distanceSavedKm: number;
    fuelSavedLiters: number;
    costSavedEuros: number;
  };
  confidence: number;
  algorithm: string;
}

interface SmartRouteSession {
  id: string;
  route_id: string;
  optimization_algorithm: string;
  input_constraints: any;
  predicted_savings: any;
  actual_savings?: any;
  success_rate?: number;
  learning_data: any;
  applied_at?: string;
  created_at: string;
}

export const useSmartRouting = () => {
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [lastOptimization, setLastOptimization] = useState<OptimizationResult | null>(null);
  const [optimizationHistory, setOptimizationHistory] = useState<SmartRouteSession[]>([]);
  const { user } = useSimpleAuth();
  const { toast } = useToast();

  const optimizeRoute = useCallback(async (request: OptimizationRequest) => {
    if (!user) throw new Error('User not authenticated');

    setIsOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('smart-route-optimization', {
        body: request
      });

      if (error) throw error;

      const result: OptimizationResult = data;
      setLastOptimization(result);

      return result;
    } catch (error: unknown) {
      console.error('Error optimizing route:', error);
      throw error;
    } finally {
      setIsOptimizing(false);
    }
  }, [user]);

  const applyOptimization = useCallback(async (routeId: string, optimization: OptimizationResult) => {
    if (!user) throw new Error('User not authenticated');

    try {
      // Get current user's company
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) {
        throw new Error('Company not found');
      }

      // Update the route_customers table with new sort order
      const updatePromises = optimization.optimizedOrder.map((customer, index) => 
        supabase
          .from('route_customers')
          .update({ sort_order: index + 1 })
          .eq('route_id', routeId)
          .eq('customer_id', customer.id)
      );

      const results = await Promise.all(updatePromises);
      
      // Check if any updates failed
      const errors = results.filter(result => result.error);
      if (errors.length > 0) {
        throw new Error(`Failed to update ${errors.length} customer orders`);
      }

      // Update the smart route session to mark as applied
      const { error: sessionError } = await supabase
        .from('smart_route_sessions')
        .update({ 
          applied_at: new Date().toISOString()
        })
        .eq('route_id', routeId)
        .eq('company_id', profile.company_id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (sessionError) {
        logger.warn('Failed to update session applied_at:', sessionError);
      }

      // Log the route optimization in optimization sessions
      await supabase
        .from('route_optimization_sessions')
        .insert({
          route_id: routeId,
          company_id: profile.company_id,
          optimization_type: 'smart_ai',
          optimized_by: user.id,
          original_order: [], // Would need original order from route
          optimized_order: optimization.optimizedOrder.map((c, idx) => ({
            id: c.id,
            name: c.name,
            sort_order: idx + 1,
            importance_score: c.importance_score
          })),
          optimization_score: Math.round(optimization.confidence * 100),
          applied_at: new Date().toISOString()
        });

      return true;
    } catch (error: unknown) {
      console.error('Error applying optimization:', error);
      throw error;
    }
  }, [user]);

  const loadOptimizationHistory = useCallback(async (routeId?: string) => {
    if (!user) return;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) return;

      let query = supabase
        .from('smart_route_sessions')
        .select('*')
        .eq('company_id', profile.company_id)
        .order('created_at', { ascending: false });

      if (routeId) {
        query = query.eq('route_id', routeId);
      }

      const { data, error } = await query.limit(20);

      if (error) throw error;

      setOptimizationHistory(data || []);
    } catch (error: unknown) {
      console.error('Error loading optimization history:', error);
    }
  }, [user]);

  const predictDeliveryTime = useCallback(async (routeId: string, customerId?: string, targetDate?: string) => {
    if (!user) throw new Error('User not authenticated');

    try {
      const { data, error } = await supabase.functions.invoke('predict-delivery-times', {
        body: {
          routeId,
          customerId,
          targetDate: targetDate || new Date().toISOString()
        }
      });

      if (error) throw error;

      return data;
    } catch (error: unknown) {
      console.error('Error predicting delivery time:', error);
      throw error;
    }
  }, [user]);

  const analyzeRouteEfficiency = useCallback(async (routeId: string, period: 'week' | 'month' | 'quarter' = 'month') => {
    if (!user) return null;

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) return null;

      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      switch (period) {
        case 'week':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(startDate.getMonth() - 1);
          break;
        case 'quarter':
          startDate.setMonth(startDate.getMonth() - 3);
          break;
      }

      // Get historical performance data
      const { data: performanceData } = await supabase
        .from('route_performance_history')
        .select('*')
        .eq('route_id', routeId)
        .eq('company_id', profile.company_id)
        .gte('date', startDate.toISOString().split('T')[0])
        .lte('date', endDate.toISOString().split('T')[0])
        .order('date', { ascending: false });

      if (!performanceData || performanceData.length === 0) {
        return null;
      }

      // Calculate efficiency metrics
      const totalTasks = performanceData.reduce((sum, p) => sum + p.tasks_total, 0);
      const completedTasks = performanceData.reduce((sum, p) => sum + p.tasks_completed, 0);
      const avgDuration = performanceData.reduce((sum, p) => sum + (p.actual_duration_minutes || 0), 0) / performanceData.length;
      const avgDistance = performanceData.reduce((sum, p) => sum + (p.actual_distance_km || 0), 0) / performanceData.length;

      const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      const efficiencyScore = Math.min(100, completionRate * 0.7 + (avgDistance > 0 ? Math.max(0, 100 - avgDuration / avgDistance) : 0) * 0.3);

      return {
        period,
        completionRate: Math.round(completionRate),
        efficiencyScore: Math.round(efficiencyScore),
        avgDuration: Math.round(avgDuration),
        avgDistance: Math.round(avgDistance * 100) / 100,
        totalDays: performanceData.length,
        recommendations: generateEfficiencyRecommendations(completionRate, efficiencyScore, avgDuration, avgDistance)
      };

    } catch (error: unknown) {
      console.error('Error analyzing route efficiency:', error);
      return null;
    }
  }, [user]);

  return {
    optimizeRoute,
    applyOptimization,
    loadOptimizationHistory,
    predictDeliveryTime,
    analyzeRouteEfficiency,
    isOptimizing,
    lastOptimization,
    optimizationHistory
  };
};

// Helper function to generate efficiency recommendations
const generateEfficiencyRecommendations = (
  completionRate: number,
  efficiencyScore: number,
  avgDuration: number,
  avgDistance: number
): string[] => {
  const recommendations = [];

  if (completionRate < 80) {
    recommendations.push("Verhoog de completion rate door betere planning en meer tijd per klant");
  }

  if (efficiencyScore < 70) {
    recommendations.push("Optimaliseer de route volgorde om de efficiency te verbeteren");
  }

  if (avgDuration > 480) { // More than 8 hours
    recommendations.push("Overweeg om de route op te splitsen in kleinere delen");
  }

  if (avgDistance > 100) { // More than 100km per day
    recommendations.push("Analyseer clustering van klanten om reisafstand te reduceren");
  }

  if (recommendations.length === 0) {
    recommendations.push("Route presteert goed! Overweeg kleine optimalisaties voor verdere verbetering");
  }

  return recommendations;
};