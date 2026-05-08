import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PredictionRequest {
  routeId: string;
  customerId?: string;
  targetDate: string;
  weatherConditions?: {
    temperature: number;
    precipitation: number;
    windSpeed: number;
  };
}

interface DeliveryTimePrediction {
  estimatedDuration: number; // in minutes
  confidence: number; // 0-1
  factors: {
    historicalAverage: number;
    trafficImpact: number;
    weatherImpact: number;
    driverPerformance: number;
    dayOfWeek: number;
    timeOfDay: number;
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Get the user's company_id
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('company_id')
      .eq('id', user.id)
      .single();

    if (!profile?.company_id) {
      return new Response(JSON.stringify({ error: 'Company not found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { routeId, customerId, targetDate, weatherConditions }: PredictionRequest = await req.json();

    // Get historical data for the route
    const { data: historicalData } = await supabaseClient
      .from('route_performance_history')
      .select('actual_duration_minutes, driver_id, date')
      .eq('route_id', routeId)
      .eq('company_id', profile.company_id)
      .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]) // Last 90 days
      .order('date', { ascending: false });

    // Get customer visit history if customerId provided
    let customerData = null;
    if (customerId) {
      const { data } = await supabaseClient
        .from('customer_visit_history')
        .select('actual_time_minutes, visit_date')
        .eq('customer_id', customerId)
        .gte('visit_date', new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]) // Last 60 days
        .order('visit_date', { ascending: false });
      customerData = data;
    }

    // Calculate prediction using ML-like algorithm
    const prediction = calculateDeliveryTimePrediction(
      historicalData || [],
      customerData,
      new Date(targetDate),
      weatherConditions
    );

    // Store the prediction in the database
    await supabaseClient
      .from('ml_predictions')
      .insert({
        company_id: profile.company_id,
        prediction_type: 'delivery_time',
        target_date: targetDate.split('T')[0],
        target_entity_id: customerId || routeId,
        predicted_value: {
          estimatedDuration: prediction.estimatedDuration,
          factors: prediction.factors
        },
        confidence_score: prediction.confidence,
        model_version: 'v1.0'
      });

    return new Response(JSON.stringify(prediction), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in predict-delivery-times:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function calculateDeliveryTimePrediction(
  historicalData: any[], 
  customerData: any[] | null, 
  targetDate: Date,
  weatherConditions?: { temperature: number; precipitation: number; windSpeed: number }
): DeliveryTimePrediction {
  
  const dayOfWeek = targetDate.getDay();
  const hour = targetDate.getHours();
  
  // Calculate historical average
  const durations = historicalData.map(d => d.actual_duration_minutes).filter(d => d != null);
  const historicalAverage = durations.length > 0 
    ? durations.reduce((a, b) => a + b, 0) / durations.length 
    : 60; // Default 60 minutes

  // Day of week impact (Monday = more traffic)
  const dayOfWeekMultiplier = [1.1, 1.0, 1.0, 1.0, 1.0, 0.9, 0.8][dayOfWeek];
  
  // Time of day impact (rush hours = more traffic)
  let timeOfDayMultiplier = 1.0;
  if (hour >= 7 && hour <= 9) timeOfDayMultiplier = 1.3; // Morning rush
  else if (hour >= 17 && hour <= 19) timeOfDayMultiplier = 1.2; // Evening rush
  else if (hour >= 10 && hour <= 16) timeOfDayMultiplier = 0.9; // Mid-day efficiency

  // Weather impact
  let weatherMultiplier = 1.0;
  if (weatherConditions) {
    if (weatherConditions.precipitation > 2) weatherMultiplier += 0.2; // Rain adds time
    if (weatherConditions.windSpeed > 30) weatherMultiplier += 0.1; // Strong wind
    if (weatherConditions.temperature < 0) weatherMultiplier += 0.15; // Freezing conditions
  }

  // Customer-specific adjustment
  let customerMultiplier = 1.0;
  if (customerData && customerData.length > 0) {
    const customerAverage = customerData.reduce((a, b) => a + (b.actual_time_minutes || 0), 0) / customerData.length;
    if (customerAverage > 0) {
      customerMultiplier = Math.min(Math.max(customerAverage / historicalAverage, 0.5), 2.0); // Cap between 0.5-2x
    }
  }

  // Driver performance (simplified - would use driver history in real ML)
  const driverMultiplier = 1.0; // Would calculate from driver-specific data

  const estimatedDuration = Math.round(
    historicalAverage * 
    dayOfWeekMultiplier * 
    timeOfDayMultiplier * 
    weatherMultiplier * 
    customerMultiplier * 
    driverMultiplier
  );

  // Calculate confidence based on data availability
  let confidence = 0.5; // Base confidence
  if (durations.length > 10) confidence += 0.2; // More historical data
  if (customerData && customerData.length > 3) confidence += 0.15; // Customer-specific data
  if (weatherConditions) confidence += 0.1; // Weather data available
  confidence = Math.min(confidence, 0.95); // Cap at 95%

  return {
    estimatedDuration,
    confidence,
    factors: {
      historicalAverage,
      trafficImpact: (dayOfWeekMultiplier - 1) + (timeOfDayMultiplier - 1),
      weatherImpact: weatherMultiplier - 1,
      driverPerformance: driverMultiplier - 1,
      dayOfWeek: dayOfWeekMultiplier,
      timeOfDay: timeOfDayMultiplier
    }
  };
}