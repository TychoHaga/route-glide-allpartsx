-- Create a helper function to call edge functions with service role authentication
CREATE OR REPLACE FUNCTION public.call_edge_function_with_auth(function_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  service_role_key text;
  base_url text := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/';
BEGIN
  -- Get the service role key from Supabase settings
  service_role_key := current_setting('supabase.service_role_key', true);
  
  IF service_role_key IS NULL OR service_role_key = '' THEN
    RAISE EXCEPTION 'Service role key not available';
  END IF;
  
  -- Make the HTTP request using http_post
  PERFORM extensions.http_post(
    url := base_url || function_name,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := '{}'::jsonb
  );
END;
$$;

-- Schedule the auto-create-supplier-tasks cron job at 06:00 UTC daily
SELECT cron.schedule(
  'auto-create-supplier-tasks-daily',
  '0 6 * * *',
  $$ SELECT public.call_edge_function_with_auth('auto-create-supplier-tasks'); $$
);

-- Schedule the cleanup-completed-tasks cron job at 23:59 UTC daily
SELECT cron.schedule(
  'cleanup-completed-tasks-daily',
  '59 23 * * *',
  $$ SELECT public.call_edge_function_with_auth('cleanup-completed-tasks'); $$
);