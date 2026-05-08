DROP TRIGGER IF EXISTS trg_auto_link_customer_to_routes ON public.customers;
DROP FUNCTION IF EXISTS public.auto_link_customer_to_routes();