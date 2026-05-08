-- Explicitly deny SELECT to authenticated users who are not super_admins
-- The existing "Super admins can manage all company registrations" ALL policy still allows super_admins full access
CREATE POLICY "Block non-super-admin reads on company_registrations"
ON public.company_registrations
FOR SELECT
TO authenticated
USING (get_user_role(auth.uid()) = 'super_admin'::user_role);