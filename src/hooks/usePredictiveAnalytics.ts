import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/utils/logger';

interface PredictiveAlert {
  id: string;
  alert_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  target_date?: string;
  related_entity_id?: string;
  related_entity_type?: string;
  action_required: boolean;
  is_read: boolean;
  created_at: string;
  expires_at?: string;
}

interface MLPrediction {
  id: string;
  prediction_type: string;
  target_date: string;
  target_entity_id?: string;
  predicted_value: any;
  confidence_score?: number;
  actual_value?: any;
  model_version: string;
  created_at: string;
}

interface TrendData {
  date: string;
  predicted: number;
  actual: number;
  efficiency: number;
  satisfaction: number;
}

interface PredictionRequest {
  type: 'delivery_time' | 'demand' | 'efficiency' | 'delay_risk';
  routeId?: string;
  customerId?: string;
  period: 'week' | 'month' | 'quarter';
}

export const usePredictiveAnalytics = () => {
  const [predictions, setPredictions] = useState<MLPrediction[]>([]);
  const [alerts, setAlerts] = useState<PredictiveAlert[]>([]);
  const [trendData, setTrendData] = useState<TrendData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useSimpleAuth();
  const { toast } = useToast();

  const refreshData = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Get user's company
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) {
        throw new Error('Company not found');
      }

      // Fetch predictions
      const { data: predictionsData, error: predictionsError } = await supabase
        .from('ml_predictions')
        .select('*')
        .eq('company_id', profile.company_id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (predictionsError) throw predictionsError;

      // Fetch alerts
      const { data: alertsData, error: alertsError } = await supabase
        .from('predictive_alerts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (alertsError) throw alertsError;

      // Generate mock trend data (in real implementation, this would be calculated from historical data)
      const mockTrendData = generateMockTrendData();

      setPredictions(predictionsData || []);
      setAlerts((alertsData || []).map(alert => ({
        ...alert,
        severity: (alert.severity as 'low' | 'medium' | 'high' | 'critical') || 'medium'
      })));
      setTrendData(mockTrendData);

    } catch (error: unknown) {
      console.error('Error refreshing predictive analytics data:', error);
      toast({
        title: "Fout bij laden van data",
        description: getErrorMessage(error) || "Er ging iets mis bij het laden van de voorspellingen.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [user, toast]);

  const generatePrediction = useCallback(async (request: PredictionRequest) => {
    if (!user) return;

    setIsLoading(true);
    try {
      const targetDate = new Date();
      switch (request.period) {
        case 'week':
          targetDate.setDate(targetDate.getDate() + 7);
          break;
        case 'month':
          targetDate.setMonth(targetDate.getMonth() + 1);
          break;
        case 'quarter':
          targetDate.setMonth(targetDate.getMonth() + 3);
          break;
      }

      // Call appropriate edge function based on prediction type
      let result;
      switch (request.type) {
        case 'delivery_time':
          result = await supabase.functions.invoke('predict-delivery-times', {
            body: {
              routeId: request.routeId,
              customerId: request.customerId,
              targetDate: targetDate.toISOString()
            }
          });
          break;
        default:
          // For other prediction types, create mock predictions
          result = await createMockPrediction(request, targetDate);
          break;
      }

      if (result.error) throw result.error;

      await refreshData();

      toast({
        title: "Voorspelling gegenereerd",
        description: `AI heeft een ${request.type} voorspelling gemaakt voor ${request.period}.`,
      });

    } catch (error: unknown) {
      console.error('Error generating prediction:', error);
      toast({
        title: "Voorspelling mislukt",
        description: getErrorMessage(error) || "Er ging iets mis bij het genereren van de voorspelling.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [user, toast, refreshData]);

  const dismissAlert = useCallback(async (alertId: string) => {
    try {
      const { error } = await supabase
        .from('predictive_alerts')
        .update({ is_read: true })
        .eq('id', alertId)
        .eq('user_id', user?.id);

      if (error) throw error;

      setAlerts(prev => prev.map(alert => 
        alert.id === alertId ? { ...alert, is_read: true } : alert
      ));

      toast({
        title: "Waarschuwing afgehandeld",
        description: "De waarschuwing is gemarkeerd als gelezen.",
      });

    } catch (error: unknown) {
      console.error('Error dismissing alert:', error);
      toast({
        title: "Fout bij afhandelen",
        description: getErrorMessage(error) || "Er ging iets mis bij het afhandelen van de waarschuwing.",
        variant: "destructive",
      });
    }
  }, [user, toast]);

  return {
    predictions,
    alerts,
    trendData,
    isLoading,
    generatePrediction,
    dismissAlert,
    refreshData
  };
};

// Helper functions
const createMockPrediction = async (request: PredictionRequest, targetDate: Date) => {
  const { data: profile } = await supabase
    .from('profiles')
    .select('company_id')
    .eq('id', (await supabase.auth.getUser()).data.user?.id)
    .single();

  if (!profile?.company_id) throw new Error('Company not found');

  // Create mock prediction data
  const mockValue = {
    efficiency: Math.round(75 + Math.random() * 20), // 75-95%
    confidence: Math.round(70 + Math.random() * 25), // 70-95%
    factors: {
      historical: 0.3,
      seasonal: 0.2,
      weather: 0.1,
      traffic: 0.4
    }
  };

  const { data, error } = await supabase
    .from('ml_predictions')
    .insert({
      company_id: profile.company_id,
      prediction_type: request.type,
      target_date: targetDate.toISOString().split('T')[0],
      target_entity_id: request.routeId || request.customerId,
      predicted_value: mockValue,
      confidence_score: mockValue.confidence / 100,
      model_version: 'v1.0'
    })
    .select()
    .single();

  if (error) throw error;
  return { data };
};

const generateMockTrendData = (): TrendData[] => {
  const data: TrendData[] = [];
  const now = new Date();
  
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    
    const baseEfficiency = 80 + Math.sin(i * 0.1) * 10; // Oscillating between 70-90%
    const noise = (Math.random() - 0.5) * 10; // Random noise
    
    data.push({
      date: date.toISOString().split('T')[0],
      predicted: Math.round(baseEfficiency + noise),
      actual: Math.round(baseEfficiency + noise + (Math.random() - 0.5) * 8), // Slight deviation from prediction
      efficiency: Math.round(baseEfficiency + noise),
      satisfaction: Math.round(75 + Math.random() * 20) // Random satisfaction 75-95%
    });
  }
  
  return data;
};