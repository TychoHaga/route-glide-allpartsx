CREATE OR REPLACE FUNCTION public.find_route_customer_by_barcode(_route_id uuid, _barcode text)
RETURNS TABLE (
  id uuid,
  name text,
  barcode text,
  is_active boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name, c.barcode, c.is_active
  FROM public.customers c
  JOIN public.routes r ON r.id = _route_id
  WHERE c.company_id = r.company_id
    AND c.barcode IS NOT NULL
    AND btrim(c.barcode) = btrim(_barcode)
    AND c.is_active = true
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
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
$$;

REVOKE ALL ON FUNCTION public.find_route_customer_by_barcode(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_route_customer_by_barcode(uuid, text) TO authenticated;