
-- Remove the trigger that auto-links every new customer to all routes
DROP TRIGGER IF EXISTS auto_link_customer_to_all_routes ON public.customers;

-- Remove the function
DROP FUNCTION IF EXISTS public.auto_link_customer_to_all_routes();
