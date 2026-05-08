CREATE OR REPLACE FUNCTION public.find_route_customer_by_barcode(_route_id uuid, _barcode text)
 RETURNS TABLE(id uuid, name text, barcode text, is_active boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  SELECT c.id, c.name, c.barcode, c.is_active
  FROM public.customers c
  JOIN public.routes r ON r.id = _route_id
  WHERE c.company_id = r.company_id
    AND c.is_active = true
    AND (
      (c.barcode IS NOT NULL AND btrim(c.barcode) = btrim(_barcode))
      OR btrim(c.customer_number) = btrim(_barcode)
      OR c.search_aliases ILIKE '%' || btrim(_barcode) || '%'
      -- EAN-13 stripped matching: remove check digit (last char) and leading zeros
      OR (length(btrim(_barcode)) = 13 AND btrim(_barcode) ~ '^\d+$' AND (
        btrim(c.customer_number) = ltrim(left(btrim(_barcode), 12), '0')
        OR (c.barcode IS NOT NULL AND btrim(c.barcode) = ltrim(left(btrim(_barcode), 12), '0'))
      ))
      -- Generic leading-zero stripping for any numeric barcode
      OR (btrim(_barcode) ~ '^\d+$' AND length(btrim(_barcode)) > 1 AND (
        btrim(c.customer_number) = ltrim(btrim(_barcode), '0')
        OR (c.barcode IS NOT NULL AND btrim(c.barcode) = ltrim(btrim(_barcode), '0'))
      ))
    )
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