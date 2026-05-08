
-- Remove stale route_customers entries where no pending task exists
-- These orphaned entries cause the repair function to keep recreating tasks
DELETE FROM route_customers rc
WHERE NOT EXISTS (
    SELECT 1
    FROM tasks t
    WHERE t.route_id = rc.route_id
      AND t.customer_id = rc.customer_id
      AND t.status = 'pending'
)
AND EXISTS (
    SELECT 1
    FROM tasks t
    WHERE t.route_id = rc.route_id
      AND t.customer_id = rc.customer_id
      AND t.status = 'completed'
      AND t.updated_at >= (CURRENT_DATE AT TIME ZONE 'Europe/Amsterdam')
);

-- Also update repair function to NOT recreate tasks from route_customers
-- when the customer was removed (completed task exists but no pending)
-- Instead, make the add_customer_to_route_secure function the ONLY way to add
