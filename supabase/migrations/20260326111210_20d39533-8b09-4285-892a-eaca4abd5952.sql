-- Enable realtime for missing tables
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE suppliers;
ALTER PUBLICATION supabase_realtime ADD TABLE route_customers;
ALTER PUBLICATION supabase_realtime ADD TABLE route_suppliers;