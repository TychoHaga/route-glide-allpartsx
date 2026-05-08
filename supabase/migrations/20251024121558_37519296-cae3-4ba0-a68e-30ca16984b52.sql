-- Grant necessary permissions to authenticated users for customers table
GRANT ALL ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;

-- Also ensure permissions are set for other critical tables
GRANT ALL ON public.route_customers TO authenticated;
GRANT ALL ON public.route_customers TO service_role;

GRANT ALL ON public.driver_customer_access TO authenticated;
GRANT ALL ON public.driver_customer_access TO service_role;

GRANT ALL ON public.tasks TO authenticated;
GRANT ALL ON public.tasks TO service_role;