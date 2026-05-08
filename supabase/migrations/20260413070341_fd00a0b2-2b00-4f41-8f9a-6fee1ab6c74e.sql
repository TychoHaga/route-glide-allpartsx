
-- 1. Update has_role to verify approved + is_active
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON ur.user_id = p.id
    WHERE ur.user_id = _user_id
      AND ur.role = _role
      AND p.approved = true
      AND p.is_active = true
  )
$$;

-- 2. Drop old permissive realtime policy and create scoped one
-- Note: realtime.messages policies use extension_name for topic identification
-- We restrict to users whose company_id matches, using channel-level RLS on the tables themselves
-- Since Supabase Realtime respects table-level RLS for postgres_changes, 
-- the real protection is that each table's RLS already filters by company_id.
-- However, the realtime.messages policy should still be tightened.

DO $$
BEGIN
  -- Drop existing policies on realtime.messages
  DROP POLICY IF EXISTS "Authenticated users can read realtime messages" ON "realtime"."messages";
  DROP POLICY IF EXISTS "authenticated_users_realtime" ON "realtime"."messages";
  DROP POLICY IF EXISTS "Users can subscribe to own company channels" ON "realtime"."messages";
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Realtime postgres_changes already respect table-level RLS policies which are company-scoped.
-- The realtime.messages policy just needs to ensure only approved/active users can subscribe.
-- Since get_user_company_id now checks approved+is_active, we use it as gatekeeper.
CREATE POLICY "Approved users can read realtime messages"
ON "realtime"."messages"
FOR SELECT
TO authenticated
USING (
  public.get_user_company_id(auth.uid()) IS NOT NULL
);
