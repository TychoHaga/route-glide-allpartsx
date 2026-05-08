
-- 1. Remove SELECT policy on password_reset_tokens
DROP POLICY IF EXISTS "Users can read own reset tokens" ON public.password_reset_tokens;

-- 2. Fix realtime topic scoping: anchor the company_id match
-- Drop existing policies
DROP POLICY IF EXISTS "Users receive realtime for own company" ON realtime.messages;
DROP POLICY IF EXISTS "Approved users can read realtime messages" ON realtime.messages;

-- Recreate with anchored topic matching
-- The client subscribes to channel "app-sync-<company_id>" which becomes topic "realtime:app-sync-<company_id>"
CREATE POLICY "Users receive realtime for own company"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.approved = true
      AND p.is_active = true
      AND p.company_id IS NOT NULL
      AND (
        -- Exact match for the expected channel format
        topic = 'realtime:app-sync-' || p.company_id::text
        -- Also allow super_admins to see all channels
        OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
      )
  )
);
