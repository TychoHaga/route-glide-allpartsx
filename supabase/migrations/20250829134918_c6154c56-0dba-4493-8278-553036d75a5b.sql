-- Add unique constraint to prevent multiple active location records per driver
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS idx_driver_locations_unique_active 
ON driver_locations (driver_id) 
WHERE is_active = true;