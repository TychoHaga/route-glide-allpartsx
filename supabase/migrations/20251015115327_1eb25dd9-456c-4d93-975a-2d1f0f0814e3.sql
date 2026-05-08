-- Drop the existing view
DROP VIEW IF EXISTS public.route_efficiency_view;

-- Recreate the view without SECURITY DEFINER
CREATE VIEW public.route_efficiency_view AS
SELECT 
  r.id as route_id,
  r.name as route_name,
  r.company_id,
  COUNT(DISTINCT t.id) as total_tasks,
  COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END) as completed_tasks,
  CASE 
    WHEN COUNT(DISTINCT t.id) > 0 
    THEN ROUND((COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END)::numeric / COUNT(DISTINCT t.id)::numeric) * 100, 2)
    ELSE 0 
  END as completion_percentage,
  COUNT(DISTINCT t.assigned_driver_id) as active_drivers,
  ROUND(AVG(t.duration_minutes), 2) as avg_task_duration
FROM public.routes r
LEFT JOIN public.tasks t ON t.route_id = r.id
WHERE r.is_active = true
GROUP BY r.id, r.name, r.company_id;

-- Enable RLS on the view
ALTER VIEW public.route_efficiency_view SET (security_invoker = true);

-- Grant access to authenticated users
GRANT SELECT ON public.route_efficiency_view TO authenticated;