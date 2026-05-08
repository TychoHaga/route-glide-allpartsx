
-- Add unique constraint to prevent duplicate customers in routes
ALTER TABLE route_customers 
ADD CONSTRAINT route_customers_unique_customer_per_route 
UNIQUE (route_id, customer_id);

-- Clean up any existing duplicates first (keep the one with lowest sort_order)
DELETE FROM route_customers
WHERE ctid NOT IN (
  SELECT MIN(ctid)
  FROM route_customers
  GROUP BY route_id, customer_id
);
