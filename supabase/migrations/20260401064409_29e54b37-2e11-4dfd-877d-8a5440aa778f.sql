-- Fix: drivers should also see routes they're assigned to via daily_driver_assignments
DROP POLICY IF EXISTS "drivers_see_only_assigned_routes" ON public.routes;

CREATE POLICY "drivers_see_only_assigned_routes"
ON public.routes
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'driver'::app_role)
  AND company_id = get_user_company_id(auth.uid())
  AND is_active = true
  AND (
    assigned_driver_id = auth.uid()
    OR id = ANY(get_driver_route_ids(auth.uid()))
  )
);