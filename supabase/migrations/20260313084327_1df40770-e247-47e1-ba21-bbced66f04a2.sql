-- Fix 1: password_reset_tokens - remove ALL policy, restrict to service role only
DROP POLICY IF EXISTS "Users can only access their own reset tokens" ON public.password_reset_tokens;

-- Only allow users to SELECT their own tokens (read-only), no INSERT/UPDATE/DELETE from client
CREATE POLICY "Users can read own reset tokens" ON public.password_reset_tokens
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Fix 2: route_efficiency_view - add RLS via security invoker view
-- Drop and recreate the view as SECURITY INVOKER with company scoping
DROP VIEW IF EXISTS public.route_efficiency_view;

CREATE VIEW public.route_efficiency_view
WITH (security_invoker = true)
AS
SELECT
  r.id AS route_id,
  r.name AS route_name,
  r.company_id,
  COUNT(t.id) AS total_tasks,
  COUNT(t.id) FILTER (WHERE t.status = 'completed') AS completed_tasks,
  CASE 
    WHEN COUNT(t.id) > 0 
    THEN ROUND((COUNT(t.id) FILTER (WHERE t.status = 'completed')::numeric / COUNT(t.id)::numeric) * 100, 1)
    ELSE 0 
  END AS completion_percentage,
  AVG(EXTRACT(EPOCH FROM (t.completed_at - t.created_at)) / 60) 
    FILTER (WHERE t.status = 'completed' AND t.completed_at IS NOT NULL) AS avg_task_duration,
  COUNT(DISTINCT COALESCE(r.assigned_driver_id, NULL)) AS active_drivers
FROM routes r
LEFT JOIN tasks t ON t.route_id = r.id
GROUP BY r.id, r.name, r.company_id;