-- CRITICAL SECURITY FIXES - Step 3: Final security hardening

-- 1. Enable RLS on the route_efficiency_view (if it's a table-like view)
-- Since views can't have RLS directly, we need to ensure underlying tables have proper RLS
-- The view should inherit security from the underlying tables

-- 2. Let's double-check our security functions are properly configured
-- Force update the functions to ensure search_path is applied
DO $$
BEGIN
  -- Drop and recreate functions to ensure clean state
  DROP FUNCTION IF EXISTS public.get_user_company_id(uuid);
  DROP FUNCTION IF EXISTS public.get_user_role(uuid);
  DROP FUNCTION IF EXISTS public.handle_new_user();
  DROP FUNCTION IF EXISTS public.is_admin_or_super_admin(uuid);
END $$;

-- Recreate all security definer functions with proper search_path
CREATE FUNCTION public.get_user_company_id(user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT company_id FROM public.profiles WHERE id = user_id;
$$;

CREATE FUNCTION public.get_user_role(user_id uuid)
RETURNS user_role
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.profiles WHERE id = user_id;
$$;

CREATE FUNCTION public.handle_new_user()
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
    false,
    COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL),
    true
  );
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RAISE;
END;
$$;

CREATE FUNCTION public.is_admin_or_super_admin(user_id uuid DEFAULT auth.uid())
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