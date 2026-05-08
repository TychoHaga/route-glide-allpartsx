CREATE OR REPLACE FUNCTION public.flip_tracking_to_in_progress_on_task_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.route_id IS NOT NULL
     AND OLD.status = 'pending'::task_status
     AND NEW.status IS DISTINCT FROM 'pending'::task_status
  THEN
    UPDATE public.customer_delivery_tracking
       SET status = 'in_progress',
           updated_at = now()
     WHERE route_id = NEW.route_id
       AND status = 'scheduled';
  END IF;

  RETURN NEW;
END;
$function$;