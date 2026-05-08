
-- Update get_user_primary_role to include balie
CREATE OR REPLACE FUNCTION public.get_user_primary_role(_user_id uuid)
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY 
    CASE role
      WHEN 'super_admin'::public.app_role THEN 1
      WHEN 'admin'::public.app_role THEN 2
      WHEN 'balie'::public.app_role THEN 3
      WHEN 'driver'::public.app_role THEN 4
      WHEN 'customer'::public.app_role THEN 5
    END
  LIMIT 1
$function$;

-- Update get_user_roles_array to include balie
CREATE OR REPLACE FUNCTION public.get_user_roles_array(_user_id uuid)
 RETURNS app_role[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT ARRAY_AGG(role ORDER BY 
    CASE role
      WHEN 'super_admin'::public.app_role THEN 1
      WHEN 'admin'::public.app_role THEN 2
      WHEN 'balie'::public.app_role THEN 3
      WHEN 'driver'::public.app_role THEN 4
      WHEN 'customer'::public.app_role THEN 5
    END
  )
  FROM public.user_roles
  WHERE user_id = _user_id
$function$;

-- Update get_user_role for backwards compatibility (balie maps to admin)
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
 RETURNS user_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT 
    CASE public.get_user_primary_role(user_id)
      WHEN 'super_admin'::public.app_role THEN 'super_admin'::public.user_role
      WHEN 'admin'::public.app_role THEN 'admin'::public.user_role
      WHEN 'balie'::public.app_role THEN 'admin'::public.user_role
      WHEN 'driver'::public.app_role THEN 'driver'::public.user_role
    END
$function$;

-- RLS: balie can read routes of their company
CREATE POLICY "balie_read_routes" ON public.routes
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read tasks of their company
CREATE POLICY "balie_read_tasks" ON public.tasks
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can insert tasks (to add items to routes)
CREATE POLICY "balie_insert_tasks" ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read customers of their company
CREATE POLICY "balie_read_customers" ON public.customers
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read suppliers of their company
CREATE POLICY "balie_read_suppliers" ON public.suppliers
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read driver locations of their company
CREATE POLICY "balie_read_driver_locations" ON public.driver_locations
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read profiles of their company
CREATE POLICY "balie_read_profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read/write route_customers
CREATE POLICY "balie_read_route_customers" ON public.route_customers
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.get_route_company_id(route_id) = public.get_user_company_id(auth.uid())
  );

CREATE POLICY "balie_insert_route_customers" ON public.route_customers
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.get_route_company_id(route_id) = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read/write route_suppliers
CREATE POLICY "balie_read_route_suppliers" ON public.route_suppliers
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.get_route_company_id(route_id) = public.get_user_company_id(auth.uid())
  );

CREATE POLICY "balie_insert_route_suppliers" ON public.route_suppliers
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.get_route_company_id(route_id) = public.get_user_company_id(auth.uid())
  );

-- Update add_customer_to_route_secure to allow balie
CREATE OR REPLACE FUNCTION public.add_customer_to_route_secure(_route_id uuid, _customer_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_route_company_id uuid;
  v_assigned_driver_id uuid;
  v_daily_driver_id uuid;
  v_effective_driver_id uuid;
  v_is_super_admin boolean := false;
  v_is_admin boolean := false;
  v_is_balie boolean := false;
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
         public.has_role(v_user_id, 'balie'::app_role),
         public.has_role(v_user_id, 'driver'::app_role)
  INTO v_is_super_admin, v_is_admin, v_is_balie, v_is_driver;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = v_user_id AND p.is_active = true AND p.approved = true
      AND (v_is_super_admin OR p.company_id = v_route_company_id)
  ) THEN
    RAISE EXCEPTION 'Gebruiker is niet geautoriseerd voor deze company';
  END IF;

  IF NOT (
    v_is_super_admin OR v_is_admin OR v_is_balie
    OR (v_is_driver AND public.is_driver_assigned_to_route(v_user_id, _route_id))
  ) THEN
    RAISE EXCEPTION 'Geen toegang om klanten aan deze route toe te voegen';
  END IF;

  v_effective_driver_id := v_assigned_driver_id;
  IF v_effective_driver_id IS NULL THEN
    SELECT dda.assigned_driver_id INTO v_effective_driver_id
    FROM public.daily_driver_assignments dda
    WHERE dda.route_id = _route_id AND dda.assignment_date = CURRENT_DATE
    LIMIT 1;
  END IF;

  INSERT INTO public.route_customers (route_id, customer_id)
  VALUES (_route_id, _customer_id)
  ON CONFLICT (route_id, customer_id) DO NOTHING;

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

  IF v_effective_driver_id IS NOT NULL THEN
    INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_by)
    VALUES (v_effective_driver_id, _customer_id, v_route_company_id, v_user_id)
    ON CONFLICT (driver_id, customer_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object('success', true, 'route_id', _route_id, 'customer_id', _customer_id, 'company_id', v_route_company_id);
END;
$function$;

-- Update add_supplier_to_route_secure to allow balie
CREATE OR REPLACE FUNCTION public.add_supplier_to_route_secure(_route_id uuid, _supplier_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_route_company_id uuid;
  v_assigned_driver_id uuid;
  v_is_super_admin boolean := false;
  v_is_admin boolean := false;
  v_is_balie boolean := false;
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
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = _supplier_id
      AND s.company_id = v_route_company_id
      AND s.is_active = true
  ) THEN
    RAISE EXCEPTION 'Leverancier niet gevonden';
  END IF;

  SELECT public.has_role(v_user_id, 'super_admin'::app_role),
         public.has_role(v_user_id, 'admin'::app_role),
         public.has_role(v_user_id, 'balie'::app_role),
         public.has_role(v_user_id, 'driver'::app_role)
  INTO v_is_super_admin, v_is_admin, v_is_balie, v_is_driver;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.is_active = true
      AND p.approved = true
      AND (v_is_super_admin OR p.company_id = v_route_company_id)
  ) THEN
    RAISE EXCEPTION 'Gebruiker is niet geautoriseerd voor deze company';
  END IF;

  IF NOT (
    v_is_super_admin
    OR v_is_admin
    OR v_is_balie
    OR (v_is_driver AND public.is_driver_assigned_to_route(v_user_id, _route_id))
  ) THEN
    RAISE EXCEPTION 'Geen toegang om leveranciers aan deze route toe te voegen';
  END IF;

  INSERT INTO public.route_suppliers (route_id, supplier_id)
  VALUES (_route_id, _supplier_id)
  ON CONFLICT (route_id, supplier_id) DO NOTHING;

  INSERT INTO public.tasks (company_id, route_id, supplier_id, assigned_driver_id, status)
  SELECT v_route_company_id, _route_id, _supplier_id, v_assigned_driver_id, 'pending'::task_status
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.tasks t
    WHERE t.route_id = _route_id
      AND t.supplier_id = _supplier_id
      AND t.status = 'pending'::task_status
      AND COALESCE(t.is_note, false) = false
  );

  RETURN jsonb_build_object('success', true, 'route_id', _route_id, 'supplier_id', _supplier_id);
END;
$function$;

-- Update can_view_task_photo to allow balie
CREATE OR REPLACE FUNCTION public.can_view_task_photo(_user_id uuid, _file_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _task_id uuid;
  _task_company_id uuid;
  _user_company_id uuid;
BEGIN
  IF public.has_role(_user_id, 'super_admin'::app_role) THEN
    RETURN true;
  END IF;

  SELECT company_id INTO _user_company_id
  FROM public.profiles
  WHERE id = _user_id AND is_active = true AND approved = true;

  IF _user_company_id IS NULL THEN
    RETURN false;
  END IF;

  BEGIN
    _task_id := split_part(_file_path, '/', 1)::uuid;
  EXCEPTION WHEN OTHERS THEN
    RETURN false;
  END;

  SELECT company_id INTO _task_company_id
  FROM public.tasks
  WHERE id = _task_id;

  IF _task_company_id IS NULL THEN
    RETURN public.is_admin_or_super_admin(_user_id) OR public.has_role(_user_id, 'balie'::app_role);
  END IF;

  RETURN _task_company_id = _user_company_id;
END;
$function$;

-- Update find_route_customer_by_barcode to allow balie
CREATE OR REPLACE FUNCTION public.find_route_customer_by_barcode(_route_id uuid, _barcode text)
 RETURNS TABLE(id uuid, name text, barcode text, is_active boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT c.id, c.name, c.barcode, c.is_active
  FROM public.customers c
  JOIN public.routes r ON r.id = _route_id
  WHERE c.company_id = r.company_id
    AND c.is_active = true
    AND (
      (c.barcode IS NOT NULL AND btrim(c.barcode) = btrim(_barcode))
      OR btrim(c.customer_number) = btrim(_barcode)
      OR c.search_aliases ILIKE '%' || btrim(_barcode) || '%'
      OR (length(btrim(_barcode)) = 13 AND btrim(_barcode) ~ '^\d+$' AND (
        btrim(c.customer_number) = ltrim(left(btrim(_barcode), 12), '0')
        OR (c.barcode IS NOT NULL AND btrim(c.barcode) = ltrim(left(btrim(_barcode), 12), '0'))
      ))
      OR (btrim(_barcode) ~ '^\d+$' AND length(btrim(_barcode)) > 1 AND (
        btrim(c.customer_number) = ltrim(btrim(_barcode), '0')
        OR (c.barcode IS NOT NULL AND btrim(c.barcode) = ltrim(btrim(_barcode), '0'))
      ))
    )
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
      OR public.has_role(auth.uid(), 'balie'::app_role)
      OR (
        public.has_role(auth.uid(), 'driver'::app_role)
        AND public.is_driver_assigned_to_route(auth.uid(), _route_id)
      )
    )
    AND (
      public.has_role(auth.uid(), 'super_admin'::app_role)
      OR r.company_id = public.get_user_company_id(auth.uid())
    )
  LIMIT 1;
$function$;

-- Storage policy: balie can view task photos
CREATE POLICY "balie_view_task_photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'task-photos'
    AND public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.can_view_task_photo(auth.uid(), name)
  );

-- RLS: balie can read daily_driver_assignments
CREATE POLICY "balie_read_daily_assignments" ON public.daily_driver_assignments
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND public.get_route_company_id(route_id) = public.get_user_company_id(auth.uid())
  );

-- RLS: balie can read note_templates
CREATE POLICY "balie_read_note_templates" ON public.note_templates
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'balie'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
  );
