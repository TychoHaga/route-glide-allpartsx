
-- Add unique constraint on task_id (if not exists)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'customer_delivery_tracking_task_id_key'
  ) THEN
    ALTER TABLE public.customer_delivery_tracking
    ADD CONSTRAINT customer_delivery_tracking_task_id_key UNIQUE (task_id);
  END IF;
END $$;

-- Function to automatically create customer delivery tracking when task is created
CREATE OR REPLACE FUNCTION public.auto_create_customer_delivery_tracking()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tracking_enabled boolean;
  stops_count integer;
BEGIN
  -- Only process if this is a customer task (not supplier or note)
  IF NEW.customer_id IS NULL OR NEW.is_note = true THEN
    RETURN NEW;
  END IF;
  
  -- Check if customer tracking is enabled for this company
  SELECT customer_tracking_enabled INTO tracking_enabled
  FROM public.company_feature_settings
  WHERE company_id = NEW.company_id;
  
  -- If tracking is not enabled, skip
  IF tracking_enabled IS NOT TRUE THEN
    RETURN NEW;
  END IF;
  
  -- Count remaining stops on this route
  SELECT COUNT(*) INTO stops_count
  FROM public.tasks
  WHERE route_id = NEW.route_id
    AND status = 'pending'
    AND customer_id IS NOT NULL;
  
  -- Create or update delivery tracking record
  INSERT INTO public.customer_delivery_tracking (
    company_id,
    customer_id,
    route_id,
    task_id,
    driver_id,
    status,
    stops_remaining,
    estimated_arrival,
    created_at,
    updated_at
  )
  VALUES (
    NEW.company_id,
    NEW.customer_id,
    NEW.route_id,
    NEW.id,
    NEW.assigned_driver_id,
    'scheduled',
    stops_count,
    NULL,
    NOW(),
    NOW()
  )
  ON CONFLICT (task_id) 
  DO UPDATE SET
    status = CASE 
      WHEN EXCLUDED.status = 'scheduled' THEN customer_delivery_tracking.status
      ELSE EXCLUDED.status
    END,
    stops_remaining = EXCLUDED.stops_remaining,
    driver_id = EXCLUDED.driver_id,
    updated_at = NOW();
  
  RETURN NEW;
END;
$$;

-- Create trigger on tasks table
DROP TRIGGER IF EXISTS on_task_created_create_tracking ON public.tasks;
CREATE TRIGGER on_task_created_create_tracking
  AFTER INSERT ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_customer_delivery_tracking();

-- Update function to handle task status changes
CREATE OR REPLACE FUNCTION public.update_customer_delivery_tracking_on_task_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  stops_count integer;
  tracking_status text;
BEGIN
  -- Only process customer tasks with tracking records
  IF NEW.customer_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.customer_delivery_tracking WHERE task_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;
  
  -- Determine tracking status based on task status
  tracking_status := CASE NEW.status
    WHEN 'completed' THEN 'completed'
    ELSE 'in_progress'
  END;
  
  -- Count remaining stops
  SELECT COUNT(*) INTO stops_count
  FROM public.tasks
  WHERE route_id = NEW.route_id
    AND status = 'pending'
    AND customer_id IS NOT NULL;
  
  -- Update delivery tracking
  UPDATE public.customer_delivery_tracking
  SET 
    status = tracking_status,
    stops_remaining = stops_count,
    actual_arrival = CASE WHEN NEW.status = 'completed' THEN NEW.completed_at ELSE actual_arrival END,
    driver_id = NEW.assigned_driver_id,
    updated_at = NOW()
  WHERE task_id = NEW.id;
  
  RETURN NEW;
END;
$$;

-- Create trigger for task updates
DROP TRIGGER IF EXISTS on_task_updated_update_tracking ON public.tasks;
CREATE TRIGGER on_task_updated_update_tracking
  AFTER UPDATE ON public.tasks
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status OR OLD.assigned_driver_id IS DISTINCT FROM NEW.assigned_driver_id)
  EXECUTE FUNCTION public.update_customer_delivery_tracking_on_task_change();

-- Fix existing tasks that don't have tracking records
DO $$
DECLARE
  task_record RECORD;
  tracking_enabled boolean;
  stops_count integer;
BEGIN
  FOR task_record IN 
    SELECT t.*
    FROM public.tasks t
    WHERE t.customer_id IS NOT NULL
      AND (t.is_note IS NULL OR t.is_note = false)
      AND NOT EXISTS (
        SELECT 1 FROM public.customer_delivery_tracking cdt 
        WHERE cdt.task_id = t.id
      )
  LOOP
    -- Check if tracking is enabled for this company
    SELECT customer_tracking_enabled INTO tracking_enabled
    FROM public.company_feature_settings
    WHERE company_id = task_record.company_id;
    
    IF tracking_enabled IS TRUE THEN
      -- Count stops
      SELECT COUNT(*) INTO stops_count
      FROM public.tasks
      WHERE route_id = task_record.route_id
        AND status = 'pending'
        AND customer_id IS NOT NULL;
      
      -- Create tracking record
      INSERT INTO public.customer_delivery_tracking (
        company_id,
        customer_id,
        route_id,
        task_id,
        driver_id,
        status,
        stops_remaining,
        actual_arrival,
        created_at,
        updated_at
      )
      VALUES (
        task_record.company_id,
        task_record.customer_id,
        task_record.route_id,
        task_record.id,
        task_record.assigned_driver_id,
        CASE task_record.status
          WHEN 'completed' THEN 'completed'
          ELSE 'in_progress'
        END,
        stops_count,
        task_record.completed_at,
        NOW(),
        NOW()
      )
      ON CONFLICT (task_id) DO NOTHING;
    END IF;
  END LOOP;
END $$;
