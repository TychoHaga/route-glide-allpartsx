
-- Function to ensure a pending task exists when a supplier is linked to a route
CREATE OR REPLACE FUNCTION public.ensure_supplier_task_exists()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO tasks (company_id, route_id, supplier_id, assigned_driver_id, status)
  SELECT r.company_id, NEW.route_id, NEW.supplier_id, r.assigned_driver_id, 'pending'
  FROM routes r WHERE r.id = NEW.route_id
  AND NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = NEW.route_id
      AND t.supplier_id = NEW.supplier_id
      AND t.status = 'pending'
  );
  RETURN NEW;
END;
$$;

-- Trigger: automatically create a task when a supplier is added to a route
CREATE TRIGGER trg_ensure_supplier_task
AFTER INSERT ON public.route_suppliers
FOR EACH ROW EXECUTE FUNCTION public.ensure_supplier_task_exists();
