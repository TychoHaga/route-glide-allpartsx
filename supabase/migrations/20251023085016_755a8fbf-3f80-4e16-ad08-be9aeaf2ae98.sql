-- Fix infinite recursion in RLS policies by creating security definer functions

-- 1. Create security definer function to check if driver is assigned to route
-- This breaks the recursion cycle between routes and daily_driver_assignments
CREATE OR REPLACE FUNCTION public.is_driver_assigned_to_route(_driver_id uuid, _route_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    -- Check if driver is permanently assigned
    SELECT 1 FROM public.routes 
    WHERE id = _route_id 
    AND assigned_driver_id = _driver_id
  ) OR EXISTS (
    -- Check if driver is assigned for today
    SELECT 1 FROM public.daily_driver_assignments
    WHERE route_id = _route_id
    AND assigned_driver_id = _driver_id
    AND assignment_date = CURRENT_DATE
  );
$$;

-- 2. Create function to get all route IDs a driver has access to
CREATE OR REPLACE FUNCTION public.get_driver_route_ids(_driver_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ARRAY(
    SELECT DISTINCT id FROM public.routes 
    WHERE assigned_driver_id = _driver_id
    UNION
    SELECT DISTINCT route_id FROM public.daily_driver_assignments
    WHERE assigned_driver_id = _driver_id
    AND assignment_date = CURRENT_DATE
  );
$$;

-- 3. Recreate routes policies using the security definer function
DROP POLICY IF EXISTS "Drivers see assigned routes only" ON public.routes;
CREATE POLICY "Drivers see assigned routes only"
ON public.routes FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  (public.has_role(auth.uid(), 'admin'::public.app_role) AND company_id = public.get_user_company_id(auth.uid()))
  OR
  (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
    AND public.is_driver_assigned_to_route(auth.uid(), id)
  )
);

-- 4. Recreate tasks policies using the security definer function
DROP POLICY IF EXISTS "Drivers see assigned tasks only" ON public.tasks;
CREATE POLICY "Drivers see assigned tasks only"
ON public.tasks FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  (public.has_role(auth.uid(), 'admin'::public.app_role) AND company_id = public.get_user_company_id(auth.uid()))
  OR
  (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
    AND route_id = ANY(public.get_driver_route_ids(auth.uid()))
    AND (
      customer_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.driver_customer_access dca
        WHERE dca.customer_id = tasks.customer_id
        AND dca.driver_id = auth.uid()
      )
    )
  )
);

DROP POLICY IF EXISTS "Drivers update assigned tasks" ON public.tasks;
CREATE POLICY "Drivers update assigned tasks"
ON public.tasks FOR UPDATE
USING (
  public.has_role(auth.uid(), 'driver'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
  AND route_id = ANY(public.get_driver_route_ids(auth.uid()))
);

DROP POLICY IF EXISTS "Drivers insert tasks on assigned routes" ON public.tasks;
CREATE POLICY "Drivers insert tasks on assigned routes"
ON public.tasks FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'driver'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
  AND route_id = ANY(public.get_driver_route_ids(auth.uid()))
);