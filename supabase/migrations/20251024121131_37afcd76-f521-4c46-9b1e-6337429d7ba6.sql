-- Create function to automatically grant driver access when customer is added to route
CREATE OR REPLACE FUNCTION public.grant_driver_access_for_route_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_company_id uuid;
  v_driver_record RECORD;
BEGIN
  -- Get the company_id from the route
  SELECT company_id INTO v_company_id
  FROM public.routes
  WHERE id = NEW.route_id;

  -- Grant access to permanently assigned driver
  INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
  SELECT 
    r.assigned_driver_id,
    NEW.customer_id,
    v_company_id,
    now()
  FROM public.routes r
  WHERE r.id = NEW.route_id
    AND r.assigned_driver_id IS NOT NULL
  ON CONFLICT (driver_id, customer_id) DO NOTHING;

  -- Grant access to drivers with daily assignments for this route
  INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
  SELECT DISTINCT
    dda.assigned_driver_id,
    NEW.customer_id,
    v_company_id,
    now()
  FROM public.daily_driver_assignments dda
  WHERE dda.route_id = NEW.route_id
    AND dda.assignment_date >= CURRENT_DATE
  ON CONFLICT (driver_id, customer_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Create trigger to grant driver access when customer is added to route
DROP TRIGGER IF EXISTS grant_driver_access_on_route_customer ON public.route_customers;
CREATE TRIGGER grant_driver_access_on_route_customer
  AFTER INSERT ON public.route_customers
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_driver_access_for_route_customer();

-- Also grant access when a driver is assigned to a route (for existing customers)
CREATE OR REPLACE FUNCTION public.grant_driver_access_for_existing_customers()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- When a driver is permanently assigned to a route
  IF NEW.assigned_driver_id IS NOT NULL AND (OLD.assigned_driver_id IS NULL OR OLD.assigned_driver_id != NEW.assigned_driver_id) THEN
    INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
    SELECT 
      NEW.assigned_driver_id,
      rc.customer_id,
      NEW.company_id,
      now()
    FROM public.route_customers rc
    WHERE rc.route_id = NEW.id
    ON CONFLICT (driver_id, customer_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grant_driver_access_on_route_update ON public.routes;
CREATE TRIGGER grant_driver_access_on_route_update
  AFTER UPDATE ON public.routes
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_driver_access_for_existing_customers();

-- Grant access for daily driver assignments
CREATE OR REPLACE FUNCTION public.grant_driver_access_for_daily_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_company_id uuid;
BEGIN
  -- Get the company_id from the route
  SELECT company_id INTO v_company_id
  FROM public.routes
  WHERE id = NEW.route_id;

  -- Grant access to all customers on this route
  INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
  SELECT 
    NEW.assigned_driver_id,
    rc.customer_id,
    v_company_id,
    now()
  FROM public.route_customers rc
  WHERE rc.route_id = NEW.route_id
  ON CONFLICT (driver_id, customer_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grant_driver_access_on_daily_assignment ON public.daily_driver_assignments;
CREATE TRIGGER grant_driver_access_on_daily_assignment
  AFTER INSERT ON public.daily_driver_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_driver_access_for_daily_assignment();