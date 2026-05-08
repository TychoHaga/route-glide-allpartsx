-- First delete related customer_delivery_tracking records
DELETE FROM customer_delivery_tracking
WHERE task_id IN (SELECT id FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL);

-- Then delete completed tasks
DELETE FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL;