
-- 1. Remove the redundant supplier trigger and function
DROP TRIGGER IF EXISTS trigger_create_task_for_supplier ON public.route_suppliers;
DROP FUNCTION IF EXISTS public.create_task_for_supplier();

-- 2. Replace create_task_for_customer with improved version that includes assigned_driver_id
CREATE OR REPLACE FUNCTION public.create_task_for_customer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO tasks (company_id, route_id, customer_id, assigned_driver_id, status)
  SELECT r.company_id, NEW.route_id, NEW.customer_id, r.assigned_driver_id, 'pending'
  FROM routes r WHERE r.id = NEW.route_id
  AND NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = NEW.route_id
      AND t.customer_id = NEW.customer_id
      AND t.status = 'pending'
  );
  RETURN NEW;
END;
$$;

-- 3. Clean up orphaned route_customers records (no pending task)
DELETE FROM public.route_customers rc
WHERE NOT EXISTS (
  SELECT 1 FROM tasks t
  WHERE t.route_id = rc.route_id
    AND t.customer_id = rc.customer_id
    AND t.status = 'pending'
);
