-- First remove delivery tracking records that reference tasks
DELETE FROM customer_delivery_tracking;

-- Now delete all tasks
DELETE FROM tasks;