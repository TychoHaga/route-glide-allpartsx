
-- Drop the existing admin SELECT policy that exposes crypto keys
DROP POLICY IF EXISTS "Admins can view company push subscriptions" ON public.push_subscriptions;

-- Create a safe admin view without crypto keys
CREATE OR REPLACE VIEW public.push_subscriptions_admin_view
WITH (security_invoker = true)
AS
SELECT
  id,
  user_id,
  endpoint,
  is_active,
  user_agent,
  created_at,
  updated_at
FROM public.push_subscriptions;

-- Grant authenticated users SELECT on the view
GRANT SELECT ON public.push_subscriptions_admin_view TO authenticated;
