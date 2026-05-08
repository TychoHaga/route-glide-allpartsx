import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { route_id, driver_id } = await req.json();

    console.log('Pausing route tracking:', { route_id, driver_id });

    // Validate input
    if (!route_id || !driver_id) {
      return new Response(
        JSON.stringify({ error: 'route_id and driver_id are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update tracking records: in_progress -> delayed, keep completed as is
    // Use separate updates since CASE statements aren't directly supported
    
    // First, mark in_progress as delayed
    const { error: delayError } = await supabase
      .from('customer_delivery_tracking')
      .update({ 
        status: 'delayed', 
        updated_at: new Date().toISOString() 
      })
      .eq('route_id', route_id)
      .eq('driver_id', driver_id)
      .eq('status', 'in_progress');

    if (delayError) {
      console.error('Error delaying in_progress tracking:', delayError);
    }

    // Then, mark scheduled as delayed too (optional, depending on desired behavior)
    const { error: scheduleError } = await supabase
      .from('customer_delivery_tracking')
      .update({ 
        status: 'delayed', 
        updated_at: new Date().toISOString() 
      })
      .eq('route_id', route_id)
      .eq('driver_id', driver_id)
      .eq('status', 'scheduled');

    if (scheduleError) {
      console.error('Error delaying scheduled tracking:', scheduleError);
    }

    // Count how many were affected
    const { count, error: countError } = await supabase
      .from('customer_delivery_tracking')
      .select('*', { count: 'exact', head: true })
      .eq('route_id', route_id)
      .eq('driver_id', driver_id)
      .eq('status', 'delayed');

    console.log(`Paused tracking for route ${route_id}, affected: ${count || 0}`);

    return new Response(
      JSON.stringify({
        success: true,
        records_paused: count || 0,
        route_id: route_id,
        paused_at: new Date().toISOString()
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
