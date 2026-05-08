-- Create a function to recalculate stops_remaining for all active delivery tracking records on a route
CREATE OR REPLACE FUNCTION public.recalculate_stops_remaining_on_task_insert()
RETURNS TRIGGER AS $$
DECLARE
  stops_count integer;
  tracking_record RECORD;
  customer_index integer;
BEGIN
  -- Only process customer tasks (not notes or supplier tasks)
  IF NEW.customer_id IS NULL OR NEW.is_note = true THEN
    RETURN NEW;
  END IF;
  
  -- Get the count of pending tasks for this route
  SELECT COUNT(*) INTO stops_count
  FROM public.tasks
  WHERE route_id = NEW.route_id
    AND status = 'pending'
    AND customer_id IS NOT NULL;
  
  -- Update all active tracking records for this route with recalculated stops_remaining
  -- For each customer, calculate how many stops remain until their delivery
  FOR tracking_record IN 
    SELECT cdt.id, cdt.customer_id, cdt.task_id
    FROM public.customer_delivery_tracking cdt
    WHERE cdt.route_id = NEW.route_id
      AND cdt.status NOT IN ('completed', 'delivered', 'cancelled')
  LOOP
    -- Count how many pending tasks are before this customer's task
    SELECT COUNT(*) INTO customer_index
    FROM public.tasks t
    WHERE t.route_id = NEW.route_id
      AND t.status = 'pending'
      AND t.customer_id IS NOT NULL
      AND t.id != tracking_record.task_id
      AND t.created_at <= (SELECT created_at FROM public.tasks WHERE id = tracking_record.task_id);
    
    UPDATE public.customer_delivery_tracking
    SET stops_remaining = customer_index,
        updated_at = NOW()
    WHERE id = tracking_record.id;
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for recalculating stops when tasks are inserted
DROP TRIGGER IF EXISTS recalculate_stops_on_task_insert ON public.tasks;
CREATE TRIGGER recalculate_stops_on_task_insert
AFTER INSERT ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_stops_remaining_on_task_insert();

-- Also update when tasks are deleted
CREATE OR REPLACE FUNCTION public.recalculate_stops_remaining_on_task_delete()
RETURNS TRIGGER AS $$
DECLARE
  stops_count integer;
  tracking_record RECORD;
  customer_index integer;
BEGIN
  -- Only process customer tasks
  IF OLD.customer_id IS NULL THEN
    RETURN OLD;
  END IF;
  
  -- Update all active tracking records for this route
  FOR tracking_record IN 
    SELECT cdt.id, cdt.customer_id, cdt.task_id
    FROM public.customer_delivery_tracking cdt
    WHERE cdt.route_id = OLD.route_id
      AND cdt.status NOT IN ('completed', 'delivered', 'cancelled')
  LOOP
    -- Count how many pending tasks are before this customer's task
    SELECT COUNT(*) INTO customer_index
    FROM public.tasks t
    WHERE t.route_id = OLD.route_id
      AND t.status = 'pending'
      AND t.customer_id IS NOT NULL
      AND t.id != tracking_record.task_id
      AND t.created_at <= (SELECT created_at FROM public.tasks WHERE id = tracking_record.task_id);
    
    UPDATE public.customer_delivery_tracking
    SET stops_remaining = customer_index,
        updated_at = NOW()
    WHERE id = tracking_record.id;
  END LOOP;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS recalculate_stops_on_task_delete ON public.tasks;
CREATE TRIGGER recalculate_stops_on_task_delete
AFTER DELETE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_stops_remaining_on_task_delete();