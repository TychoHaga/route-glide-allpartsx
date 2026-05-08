-- Add supplier_id column to supplier_recurring_schedules
ALTER TABLE supplier_recurring_schedules 
ADD COLUMN supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_supplier_recurring_schedules_supplier_id 
ON supplier_recurring_schedules(supplier_id);

-- Backfill existing schedules: try to match by name and address
UPDATE supplier_recurring_schedules srs
SET supplier_id = s.id
FROM suppliers s
WHERE srs.supplier_id IS NULL
  AND srs.supplier_name = s.name
  AND srs.pickup_address = s.address
  AND srs.company_id = s.company_id;