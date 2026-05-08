-- Drop existing triggers first
DROP TRIGGER IF EXISTS trigger_create_task_for_customer ON route_customers;
DROP TRIGGER IF EXISTS trigger_create_task_for_supplier ON route_suppliers;

-- Update the function to check for existing pending tasks before creating new ones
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update the function for suppliers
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the triggers
CREATE TRIGGER trigger_create_task_for_customer
  AFTER INSERT ON route_customers
  FOR EACH ROW
  EXECUTE FUNCTION create_task_for_customer();

CREATE TRIGGER trigger_create_task_for_supplier
  AFTER INSERT ON route_suppliers
  FOR EACH ROW
  EXECUTE FUNCTION create_task_for_supplier();