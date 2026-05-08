import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

const CLEANUP_TIMEZONE = 'Europe/Amsterdam';
const CLEANUP_START_HOUR = 18;

const getLocalHour = (date: Date, timeZone: string): number => {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    hour12: false,
  }).format(date);

  const parsedHour = Number(hour);
  if (Number.isNaN(parsedHour)) {
    throw new Error(`Could not parse local hour from value: ${hour}`);
  }

  return parsedHour;
};

const isAuthorizedRequest = (req: Request): boolean => {
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';
  const cronHeader = req.headers.get('x-cron-secret') ?? '';

  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';

  const hasValidServiceRole = Boolean(serviceRoleKey) && bearerToken === serviceRoleKey;
  const hasValidCronSecret = Boolean(cronSecret) && cronHeader === cronSecret;

  return hasValidServiceRole || hasValidCronSecret;
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (!isAuthorizedRequest(req)) {
    return new Response(
      JSON.stringify({ success: false, error: 'Unauthorized cleanup request' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      }
    );
  }

  try {
    const now = new Date();
    const localHour = getLocalHour(now, CLEANUP_TIMEZONE);

    if (localHour < CLEANUP_START_HOUR) {
      console.log(`⏭️ Skipping cleanup: local hour ${localHour} is before ${CLEANUP_START_HOUR}:00 (${CLEANUP_TIMEZONE})`);

      return new Response(
        JSON.stringify({
          success: true,
          skipped: true,
          reason: `Cleanup runs after ${CLEANUP_START_HOUR}:00 (${CLEANUP_TIMEZONE})`,
          currentLocalHour: localHour,
          cleanupDate: now.toISOString(),
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    console.log(`🧹 Running completed-task cleanup at local hour ${localHour} (${CLEANUP_TIMEZONE})`);

    const { data: completedTasks, error: fetchError } = await supabaseClient
      .from('tasks')
      .select('id, route_id, customer_id, supplier_id')
      .eq('status', 'completed')
      .not('completed_at', 'is', null);

    if (fetchError) {
      console.error('❌ Error fetching completed tasks:', fetchError);
      throw fetchError;
    }

    const tasksToCleanup = completedTasks ?? [];

    if (tasksToCleanup.length === 0) {
      console.log('✅ No completed tasks found for cleanup');
      return new Response(
        JSON.stringify({
          success: true,
          deletedCount: 0,
          removedCustomers: 0,
          removedSuppliers: 0,
          currentLocalHour: localHour,
          cleanupDate: now.toISOString(),
          message: 'No completed tasks to clean up',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    const customerPairSet = new Set<string>();
    const supplierPairSet = new Set<string>();

    for (const task of tasksToCleanup) {
      if (task.customer_id) {
        customerPairSet.add(`${task.route_id}:${task.customer_id}`);
      }

      if (task.supplier_id) {
        supplierPairSet.add(`${task.route_id}:${task.supplier_id}`);
      }
    }

    const supplierPairs = Array.from(supplierPairSet).map((pair) => {
      const [route_id, supplier_id] = pair.split(':');
      return { route_id, supplier_id };
    });

    const uniqueRouteIds = [...new Set(supplierPairs.map((pair) => pair.route_id))];
    const uniqueSupplierIds = [...new Set(supplierPairs.map((pair) => pair.supplier_id))];

    let activeScheduleSet = new Set<string>();

    if (uniqueRouteIds.length > 0 && uniqueSupplierIds.length > 0) {
      const { data: activeSchedules, error: activeSchedulesError } = await supabaseClient
        .from('supplier_recurring_schedules')
        .select('route_id, supplier_id')
        .eq('is_active', true)
        .in('route_id', uniqueRouteIds)
        .in('supplier_id', uniqueSupplierIds);

      if (activeSchedulesError) {
        console.error('❌ Error fetching active supplier schedules:', activeSchedulesError);
        throw activeSchedulesError;
      }

      activeScheduleSet = new Set((activeSchedules ?? []).map((item) => `${item.route_id}:${item.supplier_id}`));
    }

    let removedCustomers = 0;
    let removedSuppliers = 0;

    for (const pair of customerPairSet) {
      const [route_id, customer_id] = pair.split(':');
      const { error } = await supabaseClient
        .from('route_customers')
        .delete()
        .eq('route_id', route_id)
        .eq('customer_id', customer_id);

      if (!error) removedCustomers++;
      else console.error('⚠️ Error removing route_customer:', error.message);
    }

    for (const pair of supplierPairSet) {
      if (activeScheduleSet.has(pair)) {
        console.log(`⏭️ Skipping route_supplier removal for ${pair} - active recurring schedule exists`);
        continue;
      }

      const [route_id, supplier_id] = pair.split(':');
      const { error } = await supabaseClient
        .from('route_suppliers')
        .delete()
        .eq('route_id', route_id)
        .eq('supplier_id', supplier_id);

      if (!error) removedSuppliers++;
      else console.error('⚠️ Error removing route_supplier:', error.message);
    }

    const { error: deleteError } = await supabaseClient
      .from('tasks')
      .delete()
      .eq('status', 'completed')
      .not('completed_at', 'is', null);

    if (deleteError) {
      console.error('❌ Error deleting tasks:', deleteError);
      throw deleteError;
    }

    const deletedCount = tasksToCleanup.length;
    console.log(`✅ Deleted ${deletedCount} tasks, removed ${removedCustomers} route_customers, ${removedSuppliers} route_suppliers`);

    return new Response(
      JSON.stringify({
        success: true,
        deletedCount,
        removedCustomers,
        removedSuppliers,
        currentLocalHour: localHour,
        cleanupDate: now.toISOString(),
        message: `Cleaned up ${deletedCount} tasks, ${removedCustomers} route customers, ${removedSuppliers} route suppliers`,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error('❌ Error in cleanup-completed-tasks function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
