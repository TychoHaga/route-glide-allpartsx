-- Fix 1: Remove overly permissive profiles SELECT policy
-- The policy "Authenticated users can view profiles" allows ANY authenticated user to read ALL profiles
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;

-- The existing policies are sufficient:
-- - "Admins can manage company profiles" - admins see their company profiles
-- - "Super admins can manage all profiles" - super admins see all
-- - "Users can only view approved profiles in their company" - handles general case
-- - "Allow profile creation during user registration" - handles registration

-- Fix 2: Add policy for admins to view feedback from their company users
-- Currently only users can see their own feedback and super_admins can see all
-- Admins need to see feedback from company users to manage it
CREATE POLICY "Admins can view company feedback"
ON public.feedback
FOR SELECT
TO authenticated
USING (
  (has_role(auth.uid(), 'admin'::app_role) AND company_id = get_user_company_id(auth.uid()))
  OR has_role(auth.uid(), 'super_admin'::app_role)
);