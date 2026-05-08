-- Fix check_rate_limit to correctly respect the time window (variable name shadowing bug)
CREATE OR REPLACE FUNCTION public.check_rate_limit(p_identifier text, p_action text, p_max_requests integer DEFAULT 5, p_window_minutes integer DEFAULT 15)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  request_count integer;
  window_start_threshold timestamp with time zone;
BEGIN
  window_start_threshold := date_trunc('minute', now()) - (p_window_minutes || ' minutes')::interval;
  
  -- Clean old records outside of window
  DELETE FROM public.rate_limits 
  WHERE window_start < window_start_threshold;
  
  -- Get count within the current window
  SELECT COALESCE(SUM(count), 0) INTO request_count
  FROM public.rate_limits
  WHERE identifier = p_identifier 
    AND action = p_action 
    AND window_start >= window_start_threshold;
  
  -- If limit exceeded, block
  IF request_count >= p_max_requests THEN
    RETURN false;
  END IF;
  
  -- Record this request (bucketed per minute)
  INSERT INTO public.rate_limits (identifier, action, count, window_start)
  VALUES (p_identifier, p_action, 1, date_trunc('minute', now()))
  ON CONFLICT (identifier, action, window_start)
  DO UPDATE SET count = rate_limits.count + 1;
  
  RETURN true;
END;
$function$;