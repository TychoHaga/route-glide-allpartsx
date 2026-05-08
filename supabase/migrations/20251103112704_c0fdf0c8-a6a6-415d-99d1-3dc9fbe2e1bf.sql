-- Function to sync driver location to customer delivery tracking
CREATE OR REPLACE FUNCTION sync_driver_location_to_tracking()
RETURNS TRIGGER AS $$
BEGIN
  -- Update all active delivery tracking records for this driver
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
    AND route_id = NEW.route_id
    AND status IN ('scheduled', 'in_progress', 'delayed')
    AND NEW.is_active = true;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger to call the function after INSERT or UPDATE on driver_locations
CREATE TRIGGER trigger_sync_driver_location
  AFTER INSERT OR UPDATE ON driver_locations
  FOR EACH ROW
  EXECUTE FUNCTION sync_driver_location_to_tracking();