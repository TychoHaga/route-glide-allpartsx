-- 1. Block all client SELECT on password_reset_tokens
CREATE POLICY "No client read access to password reset tokens"
  ON public.password_reset_tokens
  FOR SELECT
  TO authenticated
  USING (false);

-- 2. Fix realtime topic matching: drop the old substring-based policy and recreate with exact match
DROP POLICY IF EXISTS "Users receive realtime scoped to own company" ON realtime.messages;

CREATE POLICY "Users receive realtime scoped to own company"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    topic = ('realtime:app-sync-' || public.get_user_company_id(auth.uid())::text)
  );