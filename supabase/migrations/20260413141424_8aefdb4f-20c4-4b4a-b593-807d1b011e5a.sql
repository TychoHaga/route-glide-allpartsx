
-- Update get_user_role() to return 'balie' for balie users
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
 RETURNS user_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  SELECT 
    CASE public.get_user_primary_role(user_id)
      WHEN 'super_admin'::public.app_role THEN 'super_admin'::public.user_role
      WHEN 'admin'::public.app_role THEN 'admin'::public.user_role
      WHEN 'balie'::public.app_role THEN 'balie'::public.user_role
      WHEN 'driver'::public.app_role THEN 'driver'::public.user_role
    END
$$;

-- Add balie manage policy for daily_driver_assignments
CREATE POLICY "balie_manage_daily_assignments"
ON public.daily_driver_assignments
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'balie'::public.app_role)
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.company_id = (SELECT r.company_id FROM public.routes r WHERE r.id = daily_driver_assignments.route_id)
    AND p.approved = true
    AND p.is_active = true
  )
)
WITH CHECK (
  public.has_role(auth.uid(), 'balie'::public.app_role)
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.company_id = (SELECT r.company_id FROM public.routes r WHERE r.id = daily_driver_assignments.route_id)
    AND p.approved = true
    AND p.is_active = true
  )
);
