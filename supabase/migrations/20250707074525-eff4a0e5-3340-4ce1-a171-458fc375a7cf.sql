
-- Verbeter de foreign key constraints en indexen voor betere performance
ALTER TABLE route_customers DROP CONSTRAINT IF EXISTS route_customers_customer_id_fkey;
ALTER TABLE route_customers DROP CONSTRAINT IF EXISTS route_customers_route_id_fkey;

ALTER TABLE route_customers ADD CONSTRAINT route_customers_customer_id_fkey 
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
ALTER TABLE route_customers ADD CONSTRAINT route_customers_route_id_fkey 
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

-- Verbeter de tasks tabel foreign keys
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_customer_id_fkey;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_route_id_fkey;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_assigned_driver_id_fkey;

ALTER TABLE tasks ADD CONSTRAINT tasks_customer_id_fkey 
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
ALTER TABLE tasks ADD CONSTRAINT tasks_route_id_fkey 
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;
ALTER TABLE tasks ADD CONSTRAINT tasks_assigned_driver_id_fkey 
  FOREIGN KEY (assigned_driver_id) REFERENCES profiles(id) ON DELETE SET NULL;

-- Verbeter de returns tabel foreign keys  
ALTER TABLE returns DROP CONSTRAINT IF EXISTS returns_customer_id_fkey;
ALTER TABLE returns DROP CONSTRAINT IF EXISTS returns_route_id_fkey;

ALTER TABLE returns ADD CONSTRAINT returns_customer_id_fkey 
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;
ALTER TABLE returns ADD CONSTRAINT returns_route_id_fkey 
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

-- Voeg performance indexen toe
CREATE INDEX IF NOT EXISTS idx_customers_company_id ON customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_is_active ON customers(is_active);
CREATE INDEX IF NOT EXISTS idx_routes_company_id ON routes(company_id);
CREATE INDEX IF NOT EXISTS idx_routes_is_active ON routes(is_active);
CREATE INDEX IF NOT EXISTS idx_tasks_route_id ON tasks(route_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_customer_id ON tasks(customer_id);
CREATE INDEX IF NOT EXISTS idx_returns_route_id ON returns(route_id);
CREATE INDEX IF NOT EXISTS idx_returns_status ON returns(status);

-- Voeg een trigger toe om automatisch taken aan te maken bij route_customers
CREATE OR REPLACE FUNCTION create_task_for_customer()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO tasks (company_id, customer_id, route_id, status)
  SELECT 
    r.company_id,
    NEW.customer_id,
    NEW.route_id,
    'pending'::task_status
  FROM routes r
  WHERE r.id = NEW.route_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_task_for_customer
  AFTER INSERT ON route_customers
  FOR EACH ROW
  EXECUTE FUNCTION create_task_for_customer();

-- Voeg een trigger toe om taken te verwijderen bij het verwijderen van route_customers
CREATE OR REPLACE FUNCTION cleanup_tasks_for_removed_customer()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM tasks 
  WHERE customer_id = OLD.customer_id 
    AND route_id = OLD.route_id 
    AND status = 'pending';
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_cleanup_tasks_for_removed_customer
  BEFORE DELETE ON route_customers
  FOR EACH ROW
  EXECUTE FUNCTION cleanup_tasks_for_removed_customer();
