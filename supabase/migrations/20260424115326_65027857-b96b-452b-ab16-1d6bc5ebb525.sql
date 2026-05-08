-- Vangnet: zodra een taak in een route niet meer 'pending' is (chauffeur is bezig),
-- markeer alle nog 'scheduled' tracking-rijen voor diezelfde route als 'in_progress'.
-- Voorkomt dat klanten "Gepland" blijven zien als start-route-tracking faalde.

CREATE OR REPLACE FUNCTION public.flip_tracking_to_in_progress_on_task_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Trigger only when status moves away from 'pending' (chauffeur is begonnen)
  IF NEW.route_id IS NOT NULL
     AND COALESCE(OLD.status, '') = 'pending'
     AND NEW.status IS DISTINCT FROM 'pending'
  THEN
    UPDATE public.customer_delivery_tracking
       SET status = 'in_progress',
           updated_at = now()
     WHERE route_id = NEW.route_id
       AND status = 'scheduled';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_flip_tracking_to_in_progress ON public.tasks;

CREATE TRIGGER trg_flip_tracking_to_in_progress
AFTER UPDATE OF status ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.flip_tracking_to_in_progress_on_task_activity();