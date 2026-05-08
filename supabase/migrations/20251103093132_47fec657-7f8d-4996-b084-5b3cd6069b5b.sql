-- Create route_suppliers table (separate from route_customers)
CREATE TABLE IF NOT EXISTS public.route_suppliers (
  route_id uuid NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  sort_order integer DEFAULT 0,
  PRIMARY KEY (route_id, supplier_id)
);

-- Add supplier_id to tasks table (so tasks can be for suppliers OR customers)
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE CASCADE;

-- Update constraint: task must have EITHER customer_id OR supplier_id (not both, not neither)
ALTER TABLE public.tasks
DROP CONSTRAINT IF EXISTS tasks_must_have_customer_or_supplier;

ALTER TABLE public.tasks
ADD CONSTRAINT tasks_must_have_customer_or_supplier
CHECK (
  (customer_id IS NOT NULL AND supplier_id IS NULL) OR
  (customer_id IS NULL AND supplier_id IS NOT NULL) OR
  (is_note = true AND customer_id IS NULL AND supplier_id IS NULL)
);

-- Migrate existing [LEVERANCIER] customers back to route_suppliers
-- Step 1: Find all customers that are actually suppliers
WITH supplier_customers AS (
  SELECT 
    c.id as customer_id,
    c.name,
    c.customer_number,
    c.address,
    s.id as supplier_id
  FROM customers c
  LEFT JOIN suppliers s ON 
    c.customer_number = 'SUP-' || s.supplier_number
  WHERE c.name LIKE '[LEVERANCIER]%'
    AND s.id IS NOT NULL
)
-- Step 2: Migrate route_customers to route_suppliers
INSERT INTO public.route_suppliers (route_id, supplier_id, sort_order)
SELECT 
  rc.route_id,
  sc.supplier_id,
  rc.sort_order
FROM route_customers rc
INNER JOIN supplier_customers sc ON sc.customer_id = rc.customer_id
ON CONFLICT (route_id, supplier_id) DO NOTHING;

-- Step 3: Update tasks to reference supplier_id instead of customer_id
WITH supplier_customers AS (
  SELECT 
    c.id as customer_id,
    s.id as supplier_id
  FROM customers c
  LEFT JOIN suppliers s ON 
    c.customer_number = 'SUP-' || s.supplier_number
  WHERE c.name LIKE '[LEVERANCIER]%'
    AND s.id IS NOT NULL
)
UPDATE public.tasks t
SET 
  supplier_id = sc.supplier_id,
  customer_id = NULL
FROM supplier_customers sc
WHERE t.customer_id = sc.customer_id;

-- Step 4: Remove supplier customers from route_customers
DELETE FROM public.route_customers
WHERE customer_id IN (
  SELECT c.id
  FROM customers c
  WHERE c.name LIKE '[LEVERANCIER]%'
);

-- Step 5: Delete the fake supplier customers
DELETE FROM public.customers
WHERE name LIKE '[LEVERANCIER]%';

-- Add RLS policies for route_suppliers
ALTER TABLE public.route_suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can manage route suppliers"
ON public.route_suppliers
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.routes r
    WHERE r.id = route_suppliers.route_id
    AND r.company_id = public.get_user_company_id(auth.uid())
  )
);

-- Update tasks RLS to handle supplier tasks
DROP POLICY IF EXISTS "Users can view tasks from their company" ON public.tasks;

CREATE POLICY "Users can view tasks from their company"
ON public.tasks
FOR SELECT
USING (
  company_id = public.get_user_company_id(auth.uid()) OR
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
);

-- Create trigger to automatically create tasks when supplier is added to route
CREATE OR REPLACE FUNCTION public.create_task_for_supplier()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.tasks (company_id, supplier_id, route_id, status)
  SELECT 
    r.company_id,
    NEW.supplier_id,
    NEW.route_id,
    'pending'::public.task_status
  FROM public.routes r
  WHERE r.id = NEW.route_id;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_create_task_for_supplier ON public.route_suppliers;

CREATE TRIGGER trigger_create_task_for_supplier
AFTER INSERT ON public.route_suppliers
FOR EACH ROW
EXECUTE FUNCTION public.create_task_for_supplier();

-- Create trigger to cleanup tasks when supplier is removed from route
CREATE OR REPLACE FUNCTION public.cleanup_tasks_for_removed_supplier()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.tasks 
  WHERE supplier_id = OLD.supplier_id 
    AND route_id = OLD.route_id 
    AND status = 'pending';
  
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trigger_cleanup_tasks_for_removed_supplier ON public.route_suppliers;

CREATE TRIGGER trigger_cleanup_tasks_for_removed_supplier
AFTER DELETE ON public.route_suppliers
FOR EACH ROW
EXECUTE FUNCTION public.cleanup_tasks_for_removed_supplier();

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_tasks_supplier_id ON public.tasks(supplier_id);
CREATE INDEX IF NOT EXISTS idx_route_suppliers_route_id ON public.route_suppliers(route_id);
CREATE INDEX IF NOT EXISTS idx_route_suppliers_supplier_id ON public.route_suppliers(supplier_id);