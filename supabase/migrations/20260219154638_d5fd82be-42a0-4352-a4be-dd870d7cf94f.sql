
-- 1. Fix overly permissive INSERT policy on App table (WITH CHECK true -> auth.uid() IS NOT NULL)
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public."App";

-- 2. Fix overly permissive INSERT policy on geocoding_cache (WITH CHECK true -> auth.uid() IS NOT NULL)
DROP POLICY IF EXISTS "Authenticated users can insert geocoding cache" ON public.geocoding_cache;
CREATE POLICY "Authenticated users can insert geocoding cache"
ON public.geocoding_cache
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- 3. Fix search_path on functions that are missing it
CREATE OR REPLACE FUNCTION public.sync_driver_location_to_tracking()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  UPDATE customer_delivery_tracking
  SET 
    current_driver_location = jsonb_build_object(
      'latitude', NEW.latitude,
      'longitude', NEW.longitude,
      'accuracy', NEW.accuracy,
      'heading', NEW.heading,
      'speed', NEW.speed,
      'timestamp', NEW.timestamp
    ),
    updated_at = now()
  WHERE 
    driver_id = NEW.driver_id 
    AND status IN ('scheduled', 'in_progress', 'delayed')
    AND NEW.is_active = true;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_tasks_for_removed_customer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  DELETE FROM public.tasks 
  WHERE customer_id = OLD.customer_id 
    AND route_id = OLD.route_id 
    AND status = 'pending';
  
  RETURN OLD;
END;
$function$;
