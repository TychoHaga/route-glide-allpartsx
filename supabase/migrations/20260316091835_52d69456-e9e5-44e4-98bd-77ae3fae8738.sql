CREATE OR REPLACE FUNCTION public.call_edge_function_with_auth(function_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  service_role_key text;
  base_url text := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/';
BEGIN
  service_role_key := current_setting('supabase.service_role_key', true);
  
  IF service_role_key IS NULL OR service_role_key = '' THEN
    RAISE EXCEPTION 'Service role key not available';
  END IF;

  PERFORM net.http_post(
    url := base_url || function_name,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := '{}'::jsonb
  );
END;
$$;