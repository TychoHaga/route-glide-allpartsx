
-- 1. Remove the trigger that auto-creates tasks when route_customers records are inserted
DROP TRIGGER IF EXISTS create_task_for_customer ON public.route_customers;

-- 2. Clean up orphaned route_customers records (no pending task = should not be linked)
DELETE FROM public.route_customers rc
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasks t
  WHERE t.route_id = rc.route_id
    AND t.customer_id = rc.customer_id
    AND t.status = 'pending'
);
