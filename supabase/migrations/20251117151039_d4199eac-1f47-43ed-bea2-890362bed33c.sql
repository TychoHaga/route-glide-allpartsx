-- Add supplier_id column to customer_visit_history
ALTER TABLE customer_visit_history 
ADD COLUMN supplier_id uuid REFERENCES suppliers(id);

-- Make customer_id nullable
ALTER TABLE customer_visit_history 
ALTER COLUMN customer_id DROP NOT NULL;

-- Add constraint: either customer_id OR supplier_id must be filled
ALTER TABLE customer_visit_history
ADD CONSTRAINT check_entity_type CHECK (
  (customer_id IS NOT NULL AND supplier_id IS NULL) OR
  (customer_id IS NULL AND supplier_id IS NOT NULL)
);

-- Add index for fast supplier lookups
CREATE INDEX idx_visit_history_supplier ON customer_visit_history(supplier_id);

-- Add index for fast date range queries (performance optimization)
CREATE INDEX idx_visit_history_date ON customer_visit_history(visit_date DESC);

-- Update RLS policies to include suppliers
DROP POLICY IF EXISTS "Users can insert visit history for their company" ON customer_visit_history;
DROP POLICY IF EXISTS "Users can view visit history from their company" ON customer_visit_history;

CREATE POLICY "Users can insert visit history for their company" ON customer_visit_history
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM customers c
    WHERE c.id = customer_visit_history.customer_id 
    AND c.company_id = get_user_company_id(auth.uid())
  )
  OR
  EXISTS (
    SELECT 1 FROM suppliers s
    WHERE s.id = customer_visit_history.supplier_id 
    AND s.company_id = get_user_company_id(auth.uid())
  )
);

CREATE POLICY "Users can view visit history from their company" ON customer_visit_history
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM customers c
    WHERE c.id = customer_visit_history.customer_id 
    AND c.company_id = get_user_company_id(auth.uid())
  )
  OR
  EXISTS (
    SELECT 1 FROM suppliers s
    WHERE s.id = customer_visit_history.supplier_id 
    AND s.company_id = get_user_company_id(auth.uid())
  )
);