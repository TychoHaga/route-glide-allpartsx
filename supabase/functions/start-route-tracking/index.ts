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

    console.log('Starting route tracking:', { route_id, driver_id });

    // Validate input
    if (!route_id || !driver_id) {
      return new Response(
        JSON.stringify({ error: 'route_id and driver_id are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get route details
    const { data: route, error: routeError } = await supabase
      .from('routes')
      .select('*, company_id')
      .eq('id', route_id)
      .eq('is_active', true)
      .single();

    if (routeError || !route) {
      console.error('Route not found:', routeError);
      return new Response(
        JSON.stringify({ error: 'Route not found or inactive' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch the latest driver location early so we can also reactivate existing tracking rows
    const { data: lastLocation } = await supabase
      .from('driver_locations')
      .select('latitude, longitude, accuracy, heading, speed, timestamp')
      .eq('driver_id', driver_id)
      .eq('is_active', true)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle();

    // Check if tracking already exists
    const { data: existingTracking } = await supabase
      .from('customer_delivery_tracking')
      .select('id, status')
      .eq('route_id', route_id)
      .eq('driver_id', driver_id)
      .in('status', ['scheduled', 'in_progress', 'delayed'])
      .limit(1);

    if (existingTracking && existingTracking.length > 0) {
      console.log('Existing tracking found, promoting route to in_progress');

      const { error: reactivateError } = await supabase
        .from('customer_delivery_tracking')
        .update({
          status: 'in_progress',
          driver_id,
          current_driver_location: lastLocation ? {
            latitude: lastLocation.latitude,
            longitude: lastLocation.longitude,
            accuracy: lastLocation.accuracy,
            heading: lastLocation.heading,
            speed: lastLocation.speed,
            timestamp: lastLocation.timestamp
          } : null,
          updated_at: new Date().toISOString()
        })
        .eq('route_id', route_id)
        .eq('driver_id', driver_id)
        .in('status', ['scheduled', 'in_progress', 'delayed']);

      if (reactivateError) {
        console.error('Error promoting existing tracking records:', reactivateError);
        return new Response(
          JSON.stringify({ error: 'Failed to update existing tracking records', details: reactivateError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Existing tracking records promoted to in_progress',
          tracking_records_created: 0,
          reactivated: true
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get all pending tasks with customer details (only customer tasks, not suppliers or notes)
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select(`
        *,
        customers (
          id,
          name,
          address
        )
      `)
      .eq('route_id', route_id)
      .eq('status', 'pending')
      .not('customer_id', 'is', null) // Only tasks with customers
      .order('created_at', { ascending: true });

    // Filter out notes
    const customerTasks = (tasks || []).filter(t => !t.is_note && t.customer_id);

    if (tasksError) {
      console.error('Error fetching tasks:', tasksError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch tasks' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!customerTasks || customerTasks.length === 0) {
      console.log('No customer tasks found for tracking');
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'No customer tasks to track',
          tracking_records_created: 0
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${customerTasks.length} customer tasks for tracking`);

    // Get existing tracking records for this route to avoid duplicates
    const { data: existingTrackingRecords } = await supabase
      .from('customer_delivery_tracking')
      .select('task_id')
      .eq('route_id', route_id)
      .not('task_id', 'is', null);

    const existingTaskIds = new Set(
      (existingTrackingRecords || []).map(t => t.task_id)
    );

    // Filter out tasks that already have tracking records
    const newTasks = customerTasks.filter(t => !existingTaskIds.has(t.id));

    console.log(`Found ${existingTaskIds.size} existing tracking records, ${newTasks.length} new tasks to track`);

    // If all tasks already have tracking, update existing records to in_progress
    if (newTasks.length === 0) {
      console.log('All tasks already have tracking records, updating status to in_progress');
      
      const { error: updateError } = await supabase
        .from('customer_delivery_tracking')
        .update({ 
          status: 'in_progress',
          driver_id: driver_id,
          current_driver_location: lastLocation ? {
            latitude: lastLocation.latitude,
            longitude: lastLocation.longitude,
            accuracy: lastLocation.accuracy,
            heading: lastLocation.heading,
            speed: lastLocation.speed,
            timestamp: lastLocation.timestamp
          } : null,
          updated_at: new Date().toISOString()
        })
        .eq('route_id', route_id)
        .in('status', ['scheduled', 'in_progress', 'delayed']);

      if (updateError) {
        console.error('Error updating existing tracking records:', updateError);
      }

      return new Response(
        JSON.stringify({
          success: true,
          tracking_records_created: 0,
          reactivated: true,
          message: 'Existing tracking records reactivated'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create tracking records only for new tasks
    // Use simple 5-minute-per-stop estimate initially, will be refined by calculate-route-eta
    const now = new Date();
    const DEFAULT_STOP_TIME_MINUTES = 5;
    
    const trackingRecords = newTasks.map((task, index) => {
      // Initial ETA: 5 minutes per stop (will be refined by calculate-route-eta)
      const estimatedArrival = new Date(now.getTime() + ((index + 1) * DEFAULT_STOP_TIME_MINUTES) * 60000);
      
      return {
        customer_id: task.customer_id,
        company_id: route.company_id,
        route_id: route_id,
        driver_id: driver_id,
        task_id: task.id,
        status: index === 0 ? 'in_progress' : 'scheduled',
        estimated_arrival: estimatedArrival.toISOString(),
        stops_remaining: newTasks.length - index,
        current_driver_location: lastLocation ? {
          latitude: lastLocation.latitude,
          longitude: lastLocation.longitude,
          accuracy: lastLocation.accuracy,
          heading: lastLocation.heading,
          speed: lastLocation.speed,
          timestamp: lastLocation.timestamp
        } : null,
        notes: null
      };
    });

    const { data: inserted, error: insertError } = await supabase
      .from('customer_delivery_tracking')
      .insert(trackingRecords)
      .select();

    if (insertError) {
      console.error('Error creating tracking records:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to create tracking records', details: insertError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Created ${inserted?.length || 0} tracking records`);

    // Calculate accurate ETAs using Mapbox (async, don't wait for response)
    try {
      console.log('Triggering intelligent ETA calculation...');
      fetch(`${supabaseUrl}/functions/v1/calculate-route-eta`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          route_id,
          driver_location: lastLocation,
          exclude_completed: true
        })
      }).then(async (res) => {
        if (res.ok) {
          const etaData = await res.json();
          console.log('ETA calculation completed:', etaData.summary);
        } else {
          console.error('ETA calculation failed:', res.status);
        }
      }).catch(err => {
        console.error('ETA calculation error:', err);
      });
    } catch (etaError) {
      console.warn('Failed to trigger ETA calculation:', etaError);
      // Don't fail the route start if ETA calculation fails
    }

    return new Response(
      JSON.stringify({
        success: true,
        tracking_records_created: inserted?.length || 0,
        route_id: route_id,
        started_at: now.toISOString()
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