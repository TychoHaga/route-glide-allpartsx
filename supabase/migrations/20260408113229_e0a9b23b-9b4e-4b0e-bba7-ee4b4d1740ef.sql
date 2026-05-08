
CREATE OR REPLACE FUNCTION public.add_customer_to_route_secure(_route_id uuid, _customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_route_company_id uuid;
  v_assigned_driver_id uuid;
  v_daily_driver_id uuid;
  v_effective_driver_id uuid;
  v_is_super_admin boolean := false;
  v_is_admin boolean := false;
  v_is_driver boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Je moet ingelogd zijn om deze actie uit te voeren';
  END IF;

  SELECT r.company_id, r.assigned_driver_id
  INTO v_route_company_id, v_assigned_driver_id
  FROM public.routes r
  WHERE r.id = _route_id;

  IF v_route_company_id IS NULL THEN
    RAISE EXCEPTION 'Route niet gevonden';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = _customer_id AND c.company_id = v_route_company_id AND c.is_active = true
  ) THEN
    RAISE EXCEPTION 'Klant niet gevonden';
  END IF;

  SELECT public.has_role(v_user_id, 'super_admin'::app_role),
         public.has_role(v_user_id, 'admin'::app_role),
         public.has_role(v_user_id, 'driver'::app_role)
  INTO v_is_super_admin, v_is_admin, v_is_driver;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = v_user_id AND p.is_active = true AND p.approved = true
      AND (v_is_super_admin OR p.company_id = v_route_company_id)
  ) THEN
    RAISE EXCEPTION 'Gebruiker is niet geautoriseerd voor deze company';
  END IF;

  IF NOT (
    v_is_super_admin OR v_is_admin
    OR (v_is_driver AND public.is_driver_assigned_to_route(v_user_id, _route_id))
  ) THEN
    RAISE EXCEPTION 'Geen toegang om klanten aan deze route toe te voegen';
  END IF;

  -- Determine effective driver: permanent assignment first, then daily assignment
  v_effective_driver_id := v_assigned_driver_id;
  IF v_effective_driver_id IS NULL THEN
    SELECT dda.assigned_driver_id INTO v_effective_driver_id
    FROM public.daily_driver_assignments dda
    WHERE dda.route_id = _route_id AND dda.assignment_date = CURRENT_DATE
    LIMIT 1;
  END IF;

  -- Upsert route link (handles re-adding after cleanup)
  INSERT INTO public.route_customers (route_id, customer_id)
  VALUES (_route_id, _customer_id)
  ON CONFLICT (route_id, customer_id) DO NOTHING;

  -- Only skip if a non-completed pending task already exists
  IF NOT EXISTS (
    SELECT 1 FROM public.tasks t
    WHERE t.route_id = _route_id
      AND t.customer_id = _customer_id
      AND t.status = 'pending'::task_status
      AND COALESCE(t.is_note, false) = false
  ) THEN
    INSERT INTO public.tasks (company_id, route_id, customer_id, assigned_driver_id, status)
    VALUES (v_route_company_id, _route_id, _customer_id, v_effective_driver_id, 'pending'::task_status);
  END IF;

  -- Grant driver_customer_access using the effective driver
  IF v_effective_driver_id IS NOT NULL THEN
    INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_by)
    VALUES (v_effective_driver_id, _customer_id, v_route_company_id, v_user_id)
    ON CONFLICT (driver_id, customer_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object('success', true, 'route_id', _route_id, 'customer_id', _customer_id, 'company_id', v_route_company_id);
END;
$$;
