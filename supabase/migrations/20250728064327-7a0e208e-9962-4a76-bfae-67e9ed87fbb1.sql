-- CRITICAL SECURITY FIXES

-- 1. Fix security definer functions by adding proper search_path
DROP FUNCTION IF EXISTS public.get_user_company_id(uuid);
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT company_id FROM public.profiles WHERE id = user_id;
$$;

DROP FUNCTION IF EXISTS public.get_user_role(uuid);
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS user_role
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.profiles WHERE id = user_id;
$$;

-- 2. Update handle_new_user function with secure search_path
DROP FUNCTION IF EXISTS public.handle_new_user();
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, approved, company_id, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'driver'),
    false, -- New user registrations require approval
    COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL),
    true
  );
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    -- Log the error and re-raise it
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RAISE;
END;
$$;

-- 3. Replace dangerous "Allow profile creation during signup" policy with secure one
DROP POLICY IF EXISTS "Allow profile creation during signup" ON public.profiles;
CREATE POLICY "Allow profile creation during user registration"
ON public.profiles
FOR INSERT
WITH CHECK (
  -- Only allow insert if the user ID matches the authenticated user
  -- and the user is not yet in the profiles table (preventing duplicates)
  id = auth.uid() 
  AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
  -- Only allow driver role for new signups (admins must be created by existing admins)
  AND role = 'driver'
  -- Ensure approval is false for new signups
  AND approved = false
);

-- 4. Create a more secure profile update policy
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
USING (id = auth.uid())
WITH CHECK (
  id = auth.uid() 
  -- Users cannot escalate their own role
  AND (role = OLD.role OR get_user_role(auth.uid()) = 'admin' OR get_user_role(auth.uid()) = 'super_admin')
  -- Users cannot approve themselves
  AND (approved = OLD.approved OR get_user_role(auth.uid()) = 'admin' OR get_user_role(auth.uid()) = 'super_admin')
);

-- 5. Add additional security function for role checking
CREATE OR REPLACE FUNCTION public.is_admin_or_super_admin(user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = user_id 
    AND role IN ('admin', 'super_admin')
    AND approved = true
    AND is_active = true
  );
$$;

-- 6. Improve notification creation policy to be more restrictive
DROP POLICY IF EXISTS "Company admins can create notifications for company users" ON public.notifications;
CREATE POLICY "Company admins can create notifications for company users"
ON public.notifications
FOR INSERT
WITH CHECK (
  public.is_admin_or_super_admin(auth.uid())
  AND company_id = public.get_user_company_id(auth.uid())
  -- Ensure the target user exists and belongs to the same company
  AND EXISTS (
    SELECT 1 FROM public.profiles p 
    WHERE p.id = user_id 
    AND p.company_id = company_id
    AND p.approved = true
    AND p.is_active = true
  )
);

-- 7. Add audit logging function for security-sensitive operations
CREATE OR REPLACE FUNCTION public.log_admin_action(
  action_type text,
  target_user_id uuid DEFAULT NULL,
  details jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Only log if user is admin or super_admin
  IF public.is_admin_or_super_admin() THEN
    INSERT INTO public.notifications (
      user_id,
      company_id,
      type,
      priority,
      title,
      message,
      related_entity_type,
      related_entity_id
    ) VALUES (
      auth.uid(),
      public.get_user_company_id(auth.uid()),
      'audit',
      'low',
      'Admin Action Logged',
      format('Action: %s | Target: %s | Details: %s', 
        action_type, 
        COALESCE(target_user_id::text, 'N/A'), 
        COALESCE(details::text, 'N/A')
      ),
      'admin_action',
      target_user_id
    );
  END IF;
END;
$$;