-- Fix foreign key constraints to allow cascade delete for customers and routes

-- Drop existing foreign key constraints
ALTER TABLE customer_visit_history DROP CONSTRAINT IF EXISTS customer_visit_history_customer_id_fkey;
ALTER TABLE customer_visit_history DROP CONSTRAINT IF EXISTS customer_visit_history_route_id_fkey;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_customer_id_fkey;
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_route_id_fkey;
ALTER TABLE returns DROP CONSTRAINT IF EXISTS returns_customer_id_fkey;
ALTER TABLE returns DROP CONSTRAINT IF EXISTS returns_route_id_fkey;
ALTER TABLE route_customers DROP CONSTRAINT IF EXISTS route_customers_customer_id_fkey;
ALTER TABLE route_customers DROP CONSTRAINT IF EXISTS route_customers_route_id_fkey;
ALTER TABLE daily_driver_assignments DROP CONSTRAINT IF EXISTS daily_driver_assignments_route_id_fkey;

-- Add foreign key constraints with CASCADE DELETE
ALTER TABLE customer_visit_history 
ADD CONSTRAINT customer_visit_history_customer_id_fkey 
FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;

ALTER TABLE customer_visit_history 
ADD CONSTRAINT customer_visit_history_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

ALTER TABLE tasks 
ADD CONSTRAINT tasks_customer_id_fkey 
FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;

ALTER TABLE tasks 
ADD CONSTRAINT tasks_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

ALTER TABLE returns 
ADD CONSTRAINT returns_customer_id_fkey 
FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;

ALTER TABLE returns 
ADD CONSTRAINT returns_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

ALTER TABLE route_customers 
ADD CONSTRAINT route_customers_customer_id_fkey 
FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE;

ALTER TABLE route_customers 
ADD CONSTRAINT route_customers_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;

ALTER TABLE daily_driver_assignments 
ADD CONSTRAINT daily_driver_assignments_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE;