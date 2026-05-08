-- FINAL SECURITY FIXES: Address remaining issues

-- 1. Add RLS policy for the route_efficiency_view since it's flagged as Security Definer View
-- Since route_efficiency_view is based on routes table, we need to ensure it respects company boundaries
ALTER TABLE IF EXISTS public.route_efficiency_view ENABLE ROW LEVEL SECURITY;

-- If the above fails (because it's a view), let's add a function instead
CREATE OR REPLACE FUNCTION public.get_route_efficiency_data()
RETURNS TABLE (
  route_id uuid,
  route_name text,
  company_id uuid,
  total_tasks bigint,
  completed_tasks bigint,
  completion_percentage numeric,
  avg_task_duration numeric,
  active_drivers bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT 
    r.id as route_id,
    r.name as route_name,
    r.company_id,
    COUNT(t.id) as total_tasks,
    COUNT(CASE WHEN t.status = 'completed' THEN 1 END) as completed_tasks,
    CASE 
      WHEN COUNT(t.id) > 0 
      THEN ROUND((COUNT(CASE WHEN t.status = 'completed' THEN 1 END)::numeric / COUNT(t.id)) * 100, 2)
      ELSE 0 
    END as completion_percentage,
    AVG(t.duration_minutes) as avg_task_duration,
    COUNT(DISTINCT da.assigned_driver_id) as active_drivers
  FROM public.routes r
  LEFT JOIN public.tasks t ON r.id = t.route_id
  LEFT JOIN public.daily_driver_assignments da ON r.id = da.route_id 
    AND da.assignment_date = CURRENT_DATE
  WHERE r.is_active = true
    AND r.company_id = public.get_user_company_id(auth.uid()) -- Ensure company isolation
  GROUP BY r.id, r.name, r.company_id;
$$;

-- 2. Create a replacement for the route_efficiency_view that respects RLS
CREATE OR REPLACE VIEW public.route_efficiency_view_secure AS
SELECT * FROM public.get_route_efficiency_data();