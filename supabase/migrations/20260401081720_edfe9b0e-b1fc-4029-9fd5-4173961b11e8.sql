
-- Remove T&R's stale route_customers entry for Buitenroute 09:15
-- It has no tasks at all, so the repair function keeps recreating pending tasks
DELETE FROM route_customers rc
WHERE rc.customer_id = 'ab21790b-a380-475e-9761-ce29af8ff3e5'
  AND rc.route_id = '2a64e0da-f247-4ea8-838f-8704ccdf9de2'
  AND NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = rc.route_id
      AND t.customer_id = rc.customer_id
      AND t.status = 'pending'
  );
