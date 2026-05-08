
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- Recreate with column-level restrictions via WITH CHECK
-- Non-admin users can only change name, phone_number, onboarding_completed, onboarding_completed_at, last_seen_at
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (
  id = auth.uid()
  AND approved IS NOT DISTINCT FROM (SELECT p.approved FROM public.profiles p WHERE p.id = auth.uid())
  AND company_id IS NOT DISTINCT FROM (SELECT p.company_id FROM public.profiles p WHERE p.id = auth.uid())
  AND is_active IS NOT DISTINCT FROM (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
  AND approved_by IS NOT DISTINCT FROM (SELECT p.approved_by FROM public.profiles p WHERE p.id = auth.uid())
  AND approved_at IS NOT DISTINCT FROM (SELECT p.approved_at FROM public.profiles p WHERE p.id = auth.uid())
  AND email IS NOT DISTINCT FROM (SELECT p.email FROM public.profiles p WHERE p.id = auth.uid())
);

-- Admins and super-admins can update any profile in their company
CREATE POLICY "Admins can update profiles in their company"
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  public.is_admin_or_super_admin(auth.uid())
  AND (
    public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR company_id = public.get_user_company_id(auth.uid())
  )
)
WITH CHECK (
  public.is_admin_or_super_admin(auth.uid())
  AND (
    public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR company_id = public.get_user_company_id(auth.uid())
  )
);
