
-- Function to auto-link new customers to all active routes of their company
CREATE OR REPLACE FUNCTION public.auto_link_customer_to_all_routes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.route_customers (route_id, customer_id, sort_order)
  SELECT r.id, NEW.id, COALESCE(
    (SELECT MAX(rc.sort_order) + 1 FROM public.route_customers rc WHERE rc.route_id = r.id),
    0
  )
  FROM public.routes r
  WHERE r.company_id = NEW.company_id
    AND r.is_active = true
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

-- Create trigger on customers table
DROP TRIGGER IF EXISTS trg_auto_link_customer_to_routes ON public.customers;
CREATE TRIGGER trg_auto_link_customer_to_routes
  AFTER INSERT ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_link_customer_to_all_routes();
