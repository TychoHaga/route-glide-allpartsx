-- Secure RPC for adding customers to routes without fragile client-side RLS timing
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
    SELECT 1
    FROM public.profiles
    WHERE id = v_user_id
      AND approved = true
      AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Je account heeft geen toegang om routes te wijzigen';
  END IF;

  SELECT company_id INTO v_route_company_id
  FROM public.routes
  WHERE id = _route_id;

  IF v_route_company_id IS NULL THEN
    RAISE EXCEPTION 'Route niet gevonden';
  END IF;

  SELECT company_id INTO v_customer_company_id
  FROM public.customers
  WHERE id = _customer_id
    AND is_active = true;

  IF v_customer_company_id IS NULL THEN
    RAISE EXCEPTION 'Klant niet gevonden';
  END IF;

  IF v_route_company_id <> v_customer_company_id THEN
    RAISE EXCEPTION 'Deze klant hoort niet bij hetzelfde bedrijf als de route';
  END IF;

  IF NOT (
    public.has_role(v_user_id, 'admin'::public.app_role)
    OR public.has_role(v_user_id, 'super_admin'::public.app_role)
    OR (
      public.has_role(v_user_id, 'driver'::public.app_role)
      AND public.is_driver_assigned_to_route(v_user_id, _route_id)
    )
  ) THEN
    RAISE EXCEPTION 'Geen toegang om klanten aan deze route toe te voegen';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.route_customers
    WHERE route_id = _route_id
      AND customer_id = _customer_id
  ) THEN
    RAISE EXCEPTION 'Deze klant zit al in deze route';
  END IF;

  INSERT INTO public.route_customers (route_id, customer_id)
  VALUES (_route_id, _customer_id);

  RETURN jsonb_build_object(
    'success', true,
    'route_id', _route_id,
    'customer_id', _customer_id
  );
END;
$$;

-- Secure RPC for adding suppliers to routes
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
    SELECT 1
    FROM public.profiles
    WHERE id = v_user_id
      AND approved = true
      AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Je account heeft geen toegang om routes te wijzigen';
  END IF;

  SELECT company_id INTO v_route_company_id
  FROM public.routes
  WHERE id = _route_id;

  IF v_route_company_id IS NULL THEN
    RAISE EXCEPTION 'Route niet gevonden';
  END IF;

  SELECT company_id INTO v_supplier_company_id
  FROM public.suppliers
  WHERE id = _supplier_id
    AND is_active = true;

  IF v_supplier_company_id IS NULL THEN
    RAISE EXCEPTION 'Leverancier niet gevonden';
  END IF;

  IF v_route_company_id <> v_supplier_company_id THEN
    RAISE EXCEPTION 'Deze leverancier hoort niet bij hetzelfde bedrijf als de route';
  END IF;

  IF NOT (
    public.has_role(v_user_id, 'admin'::public.app_role)
    OR public.has_role(v_user_id, 'super_admin'::public.app_role)
    OR (
      public.has_role(v_user_id, 'driver'::public.app_role)
      AND public.is_driver_assigned_to_route(v_user_id, _route_id)
    )
  ) THEN
    RAISE EXCEPTION 'Geen toegang om leveranciers aan deze route toe te voegen';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.route_suppliers
    WHERE route_id = _route_id
      AND supplier_id = _supplier_id
  ) THEN
    RAISE EXCEPTION 'Deze leverancier zit al in deze route';
  END IF;

  INSERT INTO public.route_suppliers (route_id, supplier_id)
  VALUES (_route_id, _supplier_id);

  RETURN jsonb_build_object(
    'success', true,
    'route_id', _route_id,
    'supplier_id', _supplier_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.add_customer_to_route_secure(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_supplier_to_route_secure(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_customer_to_route_secure(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_supplier_to_route_secure(uuid, uuid) TO authenticated;