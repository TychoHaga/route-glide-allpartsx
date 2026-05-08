
-- 1. Repair ALL existing orphaned route_suppliers links (create missing pending tasks)
INSERT INTO public.tasks (company_id, route_id, supplier_id, assigned_driver_id, status)
SELECT DISTINCT r.company_id, rs.route_id, rs.supplier_id, r.assigned_driver_id, 'pending'::task_status
FROM public.route_suppliers rs
JOIN public.routes r ON r.id = rs.route_id
JOIN public.suppliers s ON s.id = rs.supplier_id AND s.is_active = true
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasks t
  WHERE t.route_id = rs.route_id
    AND t.supplier_id = rs.supplier_id
    AND t.status = 'pending'::task_status
    AND COALESCE(t.is_note, false) = false
);

-- 2. Repair ALL existing orphaned route_customers links (create missing pending tasks)
INSERT INTO public.tasks (company_id, route_id, customer_id, assigned_driver_id, status)
SELECT DISTINCT r.company_id, rc.route_id, rc.customer_id, r.assigned_driver_id, 'pending'::task_status
FROM public.route_customers rc
JOIN public.routes r ON r.id = rc.route_id
JOIN public.customers c ON c.id = rc.customer_id AND c.is_active = true
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasks t
  WHERE t.route_id = rc.route_id
    AND t.customer_id = rc.customer_id
    AND t.status = 'pending'::task_status
    AND COALESCE(t.is_note, false) = false
);

-- 3. Create a SECURITY DEFINER function to repair orphaned links for a specific route
CREATE OR REPLACE FUNCTION public.repair_route_orphaned_tasks(_route_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_repaired_suppliers int := 0;
  v_repaired_customers int := 0;
  v_company_id uuid;
  v_assigned_driver_id uuid;
BEGIN
  SELECT r.company_id, r.assigned_driver_id
  INTO v_company_id, v_assigned_driver_id
  FROM public.routes r
  WHERE r.id = _route_id;

  IF v_company_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Route not found');
  END IF;

  -- Repair orphaned supplier links
  WITH inserted AS (
    INSERT INTO public.tasks (company_id, route_id, supplier_id, assigned_driver_id, status)
    SELECT v_company_id, rs.route_id, rs.supplier_id, v_assigned_driver_id, 'pending'::task_status
    FROM public.route_suppliers rs
    JOIN public.suppliers s ON s.id = rs.supplier_id AND s.is_active = true
    WHERE rs.route_id = _route_id
      AND NOT EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.route_id = _route_id
          AND t.supplier_id = rs.supplier_id
          AND t.status = 'pending'::task_status
          AND COALESCE(t.is_note, false) = false
      )
    RETURNING id
  )
  SELECT count(*) INTO v_repaired_suppliers FROM inserted;

  -- Repair orphaned customer links
  WITH inserted AS (
    INSERT INTO public.tasks (company_id, route_id, customer_id, assigned_driver_id, status)
    SELECT v_company_id, rc.route_id, rc.customer_id, v_assigned_driver_id, 'pending'::task_status
    FROM public.route_customers rc
    JOIN public.customers c ON c.id = rc.customer_id AND c.is_active = true
    WHERE rc.route_id = _route_id
      AND NOT EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.route_id = _route_id
          AND t.customer_id = rc.customer_id
          AND t.status = 'pending'::task_status
          AND COALESCE(t.is_note, false) = false
      )
    RETURNING id
  )
  SELECT count(*) INTO v_repaired_customers FROM inserted;

  -- Also ensure driver_customer_access for assigned driver
  IF v_assigned_driver_id IS NOT NULL THEN
    INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id)
    SELECT v_assigned_driver_id, rc.customer_id, v_company_id
    FROM public.route_customers rc
    WHERE rc.route_id = _route_id
    ON CONFLICT (driver_id, customer_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'repaired_suppliers', v_repaired_suppliers,
    'repaired_customers', v_repaired_customers
  );
END;
$$;
