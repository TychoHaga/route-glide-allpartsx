-- Fix sync_driver_location_to_tracking to match only on driver_id
-- Previously required route_id match which failed because driver_locations often have route_id = null
CREATE OR REPLACE FUNCTION sync_driver_location_to_tracking()
RETURNS TRIGGER AS $$
BEGIN
  -- Update all active delivery tracking records for this driver
  -- Match on driver_id only (not route_id) since location tracking
  -- doesn't always have route context
  UPDATE customer_delivery_tracking
  SET 
    current_driver_location = jsonb_build_object(
      'latitude', NEW.latitude,
      'longitude', NEW.longitude,
      'accuracy', NEW.accuracy,
      'heading', NEW.heading,
      'speed', NEW.speed,
      'timestamp', NEW.timestamp
    ),
    updated_at = now()
  WHERE 
    driver_id = NEW.driver_id 
    AND status IN ('scheduled', 'in_progress', 'delayed')
    AND NEW.is_active = true;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;