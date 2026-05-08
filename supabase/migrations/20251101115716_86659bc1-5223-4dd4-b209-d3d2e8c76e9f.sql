-- Function to decrement remaining stops for all pending deliveries on a route
CREATE OR REPLACE FUNCTION decrement_remaining_stops(
  p_route_id uuid,
  p_driver_id uuid
)
RETURNS void AS $$
BEGIN
  UPDATE customer_delivery_tracking
  SET stops_remaining = GREATEST(stops_remaining - 1, 0)
  WHERE route_id = p_route_id
    AND driver_id = p_driver_id
    AND status NOT IN ('delivered', 'cancelled')
    AND stops_remaining > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;