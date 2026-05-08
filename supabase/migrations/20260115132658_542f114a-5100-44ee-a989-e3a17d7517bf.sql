-- Fix profiles table: require authentication for SELECT
-- First, drop existing permissive policies that allow public access
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;

-- Create new policy requiring authentication
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- Fix driver_locations table: require authentication for SELECT
-- Drop any existing public SELECT policies
DROP POLICY IF EXISTS "Anyone can view driver locations" ON public.driver_locations;
DROP POLICY IF EXISTS "Driver locations are publicly viewable" ON public.driver_locations;

-- Create policy requiring authentication for viewing driver locations
-- Users can see locations for their own company OR super admins can see all
CREATE POLICY "Authenticated users can view driver locations"
ON public.driver_locations
FOR SELECT
TO authenticated
USING (
  -- Super admins can see all
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  -- Users can see locations for their company
  company_id = public.get_user_company_id(auth.uid())
);