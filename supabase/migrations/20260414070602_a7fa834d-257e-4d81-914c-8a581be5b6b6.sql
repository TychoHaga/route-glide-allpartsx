
-- Insert missing tasks for suppliers that are linked to routes but have no pending tasks
INSERT INTO public.tasks (company_id, route_id, supplier_id, assigned_driver_id, status)
SELECT r.company_id, rs.route_id, rs.supplier_id, r.assigned_driver_id, 'pending'
FROM public.route_suppliers rs
JOIN public.routes r ON r.id = rs.route_id
WHERE r.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.tasks t
    WHERE t.route_id = rs.route_id
      AND t.supplier_id = rs.supplier_id
      AND t.status = 'pending'
  );
