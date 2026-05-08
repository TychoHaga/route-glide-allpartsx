-- Drop the existing view with SECURITY DEFINER
DROP VIEW IF EXISTS public.route_efficiency_view;

-- Recreate the view without SECURITY DEFINER to fix the critical security issue
CREATE VIEW public.route_efficiency_view AS
SELECT 
    r.id AS route_id,
    r.name AS route_name,
    r.company_id,
    count(t.id) AS total_tasks,
    count(
        CASE
            WHEN (t.status = 'completed'::task_status) THEN 1
            ELSE NULL::integer
        END) AS completed_tasks,
        CASE
            WHEN (count(t.id) > 0) THEN round((((count(
            CASE
                WHEN (t.status = 'completed'::task_status) THEN 1
                ELSE NULL::integer
            END))::numeric / (count(t.id))::numeric) * (100)::numeric), 2)
            ELSE (0)::numeric
        END AS completion_percentage,
    avg(t.duration_minutes) AS avg_task_duration,
    count(DISTINCT da.assigned_driver_id) AS active_drivers
FROM routes r
LEFT JOIN tasks t ON (r.id = t.route_id)
LEFT JOIN daily_driver_assignments da ON ((r.id = da.route_id) AND (da.assignment_date = CURRENT_DATE))
WHERE r.is_active = true
GROUP BY r.id, r.name, r.company_id;

-- Enable RLS on the view
ALTER VIEW public.route_efficiency_view SET (security_invoker = true);

-- Add RLS policy for the view to ensure proper access control
CREATE POLICY "Company members can view route efficiency for their company" 
ON public.route_efficiency_view 
FOR SELECT 
USING (company_id = get_user_company_id(auth.uid()));