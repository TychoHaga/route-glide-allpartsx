-- One-time script to grant driver access for all existing route customers
-- This ensures all current customers on routes are visible to their drivers

-- Grant access based on permanent route assignments
INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
SELECT DISTINCT
  r.assigned_driver_id,
  rc.customer_id,
  r.company_id,
  now()
FROM public.route_customers rc
JOIN public.routes r ON rc.route_id = r.id
WHERE r.assigned_driver_id IS NOT NULL
ON CONFLICT (driver_id, customer_id) DO NOTHING;

-- Grant access based on current daily assignments
INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id, granted_at)
SELECT DISTINCT
  dda.assigned_driver_id,
  rc.customer_id,
  r.company_id,
  now()
FROM public.route_customers rc
JOIN public.routes r ON rc.route_id = r.id
JOIN public.daily_driver_assignments dda ON dda.route_id = r.id
WHERE dda.assignment_date = CURRENT_DATE
ON CONFLICT (driver_id, customer_id) DO NOTHING;