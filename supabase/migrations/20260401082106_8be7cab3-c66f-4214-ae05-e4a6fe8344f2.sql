
-- Clean up ALL stale route_customers entries across all routes
-- where no pending task exists (customer was completed or force-removed)
DELETE FROM route_customers rc
WHERE NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = rc.route_id
      AND t.customer_id = rc.customer_id
      AND t.status = 'pending'
)
AND (
    -- Has a completed task (today or any time)
    EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rc.route_id
          AND t.customer_id = rc.customer_id
          AND t.status = 'completed'
    )
    -- Or has NO tasks at all (orphaned link)
    OR NOT EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rc.route_id
          AND t.customer_id = rc.customer_id
    )
);

-- Same for route_suppliers
DELETE FROM route_suppliers rs
WHERE NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = rs.route_id
      AND t.supplier_id = rs.supplier_id
      AND t.status = 'pending'
)
AND NOT EXISTS (
    SELECT 1 FROM supplier_recurring_schedules srs
    WHERE srs.route_id = rs.route_id
      AND srs.supplier_id = rs.supplier_id
      AND srs.is_active = true
)
AND (
    EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rs.route_id
          AND t.supplier_id = rs.supplier_id
          AND t.status = 'completed'
    )
    OR NOT EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rs.route_id
          AND t.supplier_id = rs.supplier_id
    )
);
