-- Enable realtime for routes table
ALTER TABLE public.routes REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.routes;

-- Enable realtime for customers table  
ALTER TABLE public.customers REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.customers;