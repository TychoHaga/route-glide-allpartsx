import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Thin wrapper around the SQL function `public.auto_create_supplier_tasks_sql()`.
 * The SQL function is the single source of truth (also used by pg_cron).
 * This edge function exists for manual / HTTP triggers and delegates fully
 * so duplicate-prevention logic can never drift.
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const CRON_SECRET = Deno.env.get('CRON_SECRET');
    const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const providedSecret = req.headers.get('x-cron-secret');
    const authHeader = req.headers.get('authorization');

    const isValidCronSecret = CRON_SECRET && providedSecret === CRON_SECRET;
    const isValidServiceRole = SERVICE_ROLE_KEY && authHeader === `Bearer ${SERVICE_ROLE_KEY}`;

    if (!isValidCronSecret && !isValidServiceRole) {
      console.error('❌ Unauthorized: Invalid or missing authentication');
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    console.log('🤖 Delegating to SQL function auto_create_supplier_tasks_sql()');

    const { data, error } = await supabaseClient.rpc('auto_create_supplier_tasks_sql');

    if (error) {
      console.error('❌ RPC error:', error);
      return new Response(
        JSON.stringify({ success: false, error: error.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    console.log('✅ Result:', data);

    return new Response(
      JSON.stringify(data ?? { success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (error) {
    console.error('❌ Fatal error:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
