-- Clean up duplicate active location records - keep only the most recent one per driver
WITH ranked_locations AS (
  SELECT id, driver_id, 
         ROW_NUMBER() OVER (PARTITION BY driver_id ORDER BY timestamp DESC) as rn
  FROM driver_locations 
  WHERE is_active = true
)
UPDATE driver_locations 
SET is_active = false 
WHERE id IN (
  SELECT id FROM ranked_locations WHERE rn > 1
);