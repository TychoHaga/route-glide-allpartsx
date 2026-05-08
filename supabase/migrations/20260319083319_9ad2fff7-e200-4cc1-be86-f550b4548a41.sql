-- Clean up orphaned route_suppliers that have no pending tasks
DELETE FROM public.route_suppliers rs
WHERE NOT EXISTS (
  SELECT 1 FROM public.tasks t
  WHERE t.route_id = rs.route_id
    AND t.supplier_id = rs.supplier_id
    AND t.status = 'pending'
)
AND NOT EXISTS (
  SELECT 1 FROM public.supplier_recurring_schedules srs
  WHERE srs.route_id = rs.route_id
    AND srs.supplier_id = rs.supplier_id
    AND srs.is_active = true
);