
-- Drop existing permissive policies on realtime.messages
DROP POLICY IF EXISTS "Users receive realtime for own company" ON realtime.messages;
DROP POLICY IF EXISTS "Approved users can read realtime messages" ON realtime.messages;

-- Create a single scoped policy: topic must contain the user's company_id (or user is super_admin)
CREATE POLICY "Users receive realtime scoped to own company"
ON realtime.messages
FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR (
    public.get_user_company_id(auth.uid()) IS NOT NULL
    AND topic LIKE '%' || (public.get_user_company_id(auth.uid()))::text || '%'
  )
);
