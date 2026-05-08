-- Step 1: Create SECURITY DEFINER function to get route company_id without RLS blocking
CREATE OR REPLACE FUNCTION public.get_route_company_id(route_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT company_id FROM public.routes WHERE id = route_id;
$$;

-- Step 2: Drop existing policy and create improved version
DROP POLICY IF EXISTS "Company members can manage route customers" ON public.route_customers;

CREATE POLICY "Drivers and admins can manage route customers"
  ON public.route_customers
  FOR ALL
  USING (
    -- Check 1: User is approved
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND approved = true
      AND is_active = true
    )
    AND
    -- Check 2: Route belongs to user's company
    public.get_route_company_id(route_customers.route_id) = public.get_user_company_id(auth.uid())
    AND
    -- Check 3: User has permission
    (
      -- Admins can manage all routes in their company
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
      OR
      -- Drivers can only manage routes they're assigned to
      (
        public.has_role(auth.uid(), 'driver'::public.app_role)
        AND public.is_driver_assigned_to_route(auth.uid(), route_customers.route_id)
      )
    )
  )
  WITH CHECK (
    -- Same checks for INSERT/UPDATE
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND approved = true
      AND is_active = true
    )
    AND
    public.get_route_company_id(route_customers.route_id) = public.get_user_company_id(auth.uid())
    AND
    (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
      OR
      (
        public.has_role(auth.uid(), 'driver'::public.app_role)
        AND public.is_driver_assigned_to_route(auth.uid(), route_customers.route_id)
      )
    )
  );

-- Step 3: Grant execute permissions on the new function
GRANT EXECUTE ON FUNCTION public.get_route_company_id(uuid) TO authenticated;