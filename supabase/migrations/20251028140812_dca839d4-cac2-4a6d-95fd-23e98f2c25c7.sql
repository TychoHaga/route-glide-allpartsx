-- Drop bestaande policy en maak nieuwe, explicitere policies
DROP POLICY IF EXISTS "Drivers see assigned routes only" ON public.routes;
DROP POLICY IF EXISTS "Admins manage company routes" ON public.routes;

-- Admin policy: volledig beheer binnen company
CREATE POLICY "admins_manage_company_routes" ON public.routes
FOR ALL
TO authenticated
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) 
   AND company_id = public.get_user_company_id(auth.uid()))
  OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
)
WITH CHECK (
  (public.has_role(auth.uid(), 'admin'::public.app_role) 
   AND company_id = public.get_user_company_id(auth.uid()))
  OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
);

-- Driver policy: alleen SELECT van expliciet toegewezen routes
CREATE POLICY "drivers_see_only_assigned_routes" ON public.routes
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'driver'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
  AND assigned_driver_id = auth.uid()
  AND is_active = true
);

-- Unieke constraints om duplicaten te voorkomen
ALTER TABLE public.driver_route_order 
DROP CONSTRAINT IF EXISTS unique_driver_route;

ALTER TABLE public.driver_route_order 
ADD CONSTRAINT unique_driver_route 
UNIQUE (driver_id, route_id);

ALTER TABLE public.daily_driver_assignments 
DROP CONSTRAINT IF EXISTS unique_route_date;

ALTER TABLE public.daily_driver_assignments 
ADD CONSTRAINT unique_route_date 
UNIQUE (route_id, assignment_date);

-- Cleanup duplicaten in driver_route_order (behoud oudste entry per driver/route)
DELETE FROM public.driver_route_order a
USING public.driver_route_order b
WHERE a.id > b.id
  AND a.driver_id = b.driver_id
  AND a.route_id = b.route_id;