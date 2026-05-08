-- Update the secure functions to handle the case where route_suppliers/route_customers 
-- records exist but have no pending tasks (re-add scenario after cleanup)
CREATE OR REPLACE FUNCTION public.add_customer_to_route_secure(_route_id uuid, _customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_route_company_id uuid;
  v_customer_company_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Je moet ingelogd zijn om deze actie uit te voeren';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_user_id AND approved = true AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Je account heeft geen toegang om routes te wijzigen';
  END IF;

  SELECT company_id INTO v_route_company_id FROM public.routes WHERE id = _route_id;
  IF v_route_company_id IS NULL THEN RAISE EXCEPTION 'Route niet gevonden'; END IF;

  SELECT company_id INTO v_customer_company_id FROM public.customers WHERE id = _customer_id AND is_active = true;
  IF v_customer_company_id IS NULL THEN RAISE EXCEPTION 'Klant niet gevonden'; END IF;

  IF v_route_company_id <> v_customer_company_id THEN
    RAISE EXCEPTION 'Deze klant hoort niet bij hetzelfde bedrijf als de route';
  END IF;

  IF NOT (
    public.has_role(v_user_id, 'admin'::public.app_role)
    OR public.has_role(v_user_id, 'super_admin'::public.app_role)
    OR (public.has_role(v_user_id, 'driver'::public.app_role) AND public.is_driver_assigned_to_route(v_user_id, _route_id))
  ) THEN
    RAISE EXCEPTION 'Geen toegang om klanten aan deze route toe te voegen';
  END IF;

  -- Check if there's already a PENDING task (not just a route_customers record)
  IF EXISTS (
    SELECT 1 FROM public.tasks
    WHERE route_id = _route_id AND customer_id = _customer_id AND status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Deze klant heeft al een openstaande taak in deze route';
  END IF;

  -- Upsert route_customers (may already exist from a previous completed task)
  INSERT INTO public.route_customers (route_id, customer_id)
  VALUES (_route_id, _customer_id)
  ON CONFLICT (route_id, customer_id) DO NOTHING;

  -- The trigger will create the task, but if route_customers already existed,
  -- the trigger won't fire. Create the task manually in that case.
  IF NOT EXISTS (
    SELECT 1 FROM public.tasks
    WHERE route_id = _route_id AND customer_id = _customer_id AND status = 'pending'
  ) THEN
    INSERT INTO public.tasks (customer_id, route_id, status, company_id)
    VALUES (_customer_id, _route_id, 'pending', v_route_company_id);
  END IF;

  -- Grant driver access (ensures RLS visibility)
  INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
  VALUES (v_user_id, _customer_id, v_route_company_id, now())
  ON CONFLICT (driver_id, customer_id) DO NOTHING;

  RETURN jsonb_build_object('success', true, 'route_id', _route_id, 'customer_id', _customer_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.add_supplier_to_route_secure(_route_id uuid, _supplier_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_route_company_id uuid;
  v_supplier_company_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Je moet ingelogd zijn om deze actie uit te voeren';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_user_id AND approved = true AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Je account heeft geen toegang om routes te wijzigen';
  END IF;

  SELECT company_id INTO v_route_company_id FROM public.routes WHERE id = _route_id;
  IF v_route_company_id IS NULL THEN RAISE EXCEPTION 'Route niet gevonden'; END IF;

  SELECT company_id INTO v_supplier_company_id FROM public.suppliers WHERE id = _supplier_id AND is_active = true;
  IF v_supplier_company_id IS NULL THEN RAISE EXCEPTION 'Leverancier niet gevonden'; END IF;

  IF v_route_company_id <> v_supplier_company_id THEN
    RAISE EXCEPTION 'Deze leverancier hoort niet bij hetzelfde bedrijf als de route';
  END IF;

  IF NOT (
    public.has_role(v_user_id, 'admin'::public.app_role)
    OR public.has_role(v_user_id, 'super_admin'::public.app_role)
    OR (public.has_role(v_user_id, 'driver'::public.app_role) AND public.is_driver_assigned_to_route(v_user_id, _route_id))
  ) THEN
    RAISE EXCEPTION 'Geen toegang om leveranciers aan deze route toe te voegen';
  END IF;

  -- Check if there's already a PENDING task (not just a route_suppliers record)
  IF EXISTS (
    SELECT 1 FROM public.tasks
    WHERE route_id = _route_id AND supplier_id = _supplier_id AND status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Deze leverancier heeft al een openstaande taak in deze route';
  END IF;

  -- Upsert route_suppliers (may already exist from a previous completed task)
  INSERT INTO public.route_suppliers (route_id, supplier_id)
  VALUES (_route_id, _supplier_id)
  ON CONFLICT (route_id, supplier_id) DO NOTHING;

  -- The trigger will create the task, but if route_suppliers already existed,
  -- the trigger won't fire. Create the task manually in that case.
  IF NOT EXISTS (
    SELECT 1 FROM public.tasks
    WHERE route_id = _route_id AND supplier_id = _supplier_id AND status = 'pending'
  ) THEN
    INSERT INTO public.tasks (supplier_id, route_id, status, company_id)
    VALUES (_supplier_id, _route_id, 'pending', v_route_company_id);
  END IF;

  RETURN jsonb_build_object('success', true, 'route_id', _route_id, 'supplier_id', _supplier_id);
END;
$$;