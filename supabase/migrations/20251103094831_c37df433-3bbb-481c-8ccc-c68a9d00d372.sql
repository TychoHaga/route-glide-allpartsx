-- Fix search_path for the customer task creation function
CREATE OR REPLACE FUNCTION create_task_for_customer()
RETURNS TRIGGER AS $$
DECLARE
  v_company_id uuid;
BEGIN
  -- Get company_id from the route
  SELECT company_id INTO v_company_id
  FROM routes
  WHERE id = NEW.route_id;

  -- Only create task if there's no existing pending task for this customer in this route
  IF NOT EXISTS (
    SELECT 1 FROM tasks 
    WHERE route_id = NEW.route_id 
    AND customer_id = NEW.customer_id 
    AND status = 'pending'
  ) THEN
    INSERT INTO tasks (customer_id, route_id, status, company_id)
    VALUES (NEW.customer_id, NEW.route_id, 'pending', v_company_id);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Fix search_path for the supplier task creation function
CREATE OR REPLACE FUNCTION create_task_for_supplier()
RETURNS TRIGGER AS $$
DECLARE
  v_company_id uuid;
BEGIN
  -- Get company_id from the route
  SELECT company_id INTO v_company_id
  FROM routes
  WHERE id = NEW.route_id;

  -- Only create task if there's no existing pending task for this supplier in this route
  IF NOT EXISTS (
    SELECT 1 FROM tasks 
    WHERE route_id = NEW.route_id 
    AND supplier_id = NEW.supplier_id 
    AND status = 'pending'
  ) THEN
    INSERT INTO tasks (supplier_id, route_id, status, company_id)
    VALUES (NEW.supplier_id, NEW.route_id, 'pending', v_company_id);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;