
-- One-time cleanup: delete all completed tasks and related records

-- 1. Remove delivery tracking for completed tasks
DELETE FROM customer_delivery_tracking
WHERE task_id IN (
  SELECT id FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL
);

-- 2. Remove route_customers where no pending tasks remain
DELETE FROM route_customers rc
WHERE EXISTS (
  SELECT 1 FROM tasks t
  WHERE t.route_id = rc.route_id
    AND t.customer_id = rc.customer_id
    AND t.status = 'completed'
    AND t.completed_at IS NOT NULL
)
AND NOT EXISTS (
  SELECT 1 FROM tasks t
  WHERE t.route_id = rc.route_id
    AND t.customer_id = rc.customer_id
    AND t.status = 'pending'
);

-- 3. Remove route_suppliers where no pending tasks and no active schedule
DELETE FROM route_suppliers rs
WHERE EXISTS (
  SELECT 1 FROM tasks t
  WHERE t.route_id = rs.route_id
    AND t.supplier_id = rs.supplier_id
    AND t.status = 'completed'
    AND t.completed_at IS NOT NULL
)
AND NOT EXISTS (
  SELECT 1 FROM tasks t
  WHERE t.route_id = rs.route_id
    AND t.supplier_id = rs.supplier_id
    AND t.status = 'pending'
)
AND NOT EXISTS (
  SELECT 1 FROM supplier_recurring_schedules srs
  WHERE srs.route_id = rs.route_id
    AND srs.supplier_id = rs.supplier_id
    AND srs.is_active = true
);

-- 4. Delete all completed tasks
DELETE FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL;
