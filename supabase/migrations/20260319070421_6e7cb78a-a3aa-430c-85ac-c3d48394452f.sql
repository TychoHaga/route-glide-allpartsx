CREATE OR REPLACE FUNCTION public.cleanup_completed_tasks_sql()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_local_hour integer;
  v_deleted_count integer := 0;
  v_removed_customers integer := 0;
  v_removed_suppliers integer := 0;
  v_removed_tracking integer := 0;
BEGIN
  v_local_hour := EXTRACT(HOUR FROM (now() AT TIME ZONE 'Europe/Amsterdam'));
  
  IF v_local_hour < 18 THEN
    RETURN jsonb_build_object(
      'success', true,
      'skipped', true,
      'reason', 'Before 18:00 Amsterdam time',
      'currentLocalHour', v_local_hour
    );
  END IF;

  -- Remove route_customers for completed tasks (only if no pending/active tasks remain)
  WITH completed_customer_tasks AS (
    SELECT DISTINCT route_id, customer_id
    FROM tasks
    WHERE status = 'completed'
      AND completed_at IS NOT NULL
      AND customer_id IS NOT NULL
  ),
  deleted_rc AS (
    DELETE FROM route_customers rc
    USING completed_customer_tasks cct
    WHERE rc.route_id = cct.route_id
      AND rc.customer_id = cct.customer_id
      AND NOT EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rc.route_id
          AND t.customer_id = rc.customer_id
          AND t.status IN ('pending', 'in_progress')
      )
    RETURNING rc.customer_id
  )
  SELECT COUNT(*) INTO v_removed_customers FROM deleted_rc;

  -- Remove route_suppliers for completed tasks
  WITH completed_supplier_tasks AS (
    SELECT DISTINCT route_id, supplier_id
    FROM tasks
    WHERE status = 'completed'
      AND completed_at IS NOT NULL
      AND supplier_id IS NOT NULL
  ),
  deleted_rs AS (
    DELETE FROM route_suppliers rs
    USING completed_supplier_tasks cst
    WHERE rs.route_id = cst.route_id
      AND rs.supplier_id = cst.supplier_id
      AND NOT EXISTS (
        SELECT 1 FROM supplier_recurring_schedules srs
        WHERE srs.route_id = cst.route_id
          AND srs.supplier_id = cst.supplier_id
          AND srs.is_active = true
      )
      AND NOT EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.route_id = rs.route_id
          AND t.supplier_id = rs.supplier_id
          AND t.status IN ('pending', 'in_progress')
      )
    RETURNING rs.supplier_id
  )
  SELECT COUNT(*) INTO v_removed_suppliers FROM deleted_rs;

  -- Delete customer_delivery_tracking records for completed tasks BEFORE deleting tasks
  WITH deleted_tracking AS (
    DELETE FROM customer_delivery_tracking
    WHERE task_id IN (
      SELECT id FROM tasks
      WHERE status = 'completed'
        AND completed_at IS NOT NULL
    )
    RETURNING id
  )
  SELECT COUNT(*) INTO v_removed_tracking FROM deleted_tracking;

  -- Now delete completed tasks
  WITH deleted_tasks AS (
    DELETE FROM tasks
    WHERE status = 'completed'
      AND completed_at IS NOT NULL
    RETURNING id
  )
  SELECT COUNT(*) INTO v_deleted_count FROM deleted_tasks;

  RAISE LOG 'Cleanup: deleted % tasks, removed % tracking, % route_customers, % route_suppliers',
    v_deleted_count, v_removed_tracking, v_removed_customers, v_removed_suppliers;

  RETURN jsonb_build_object(
    'success', true,
    'deletedCount', v_deleted_count,
    'removedTracking', v_removed_tracking,
    'removedCustomers', v_removed_customers,
    'removedSuppliers', v_removed_suppliers,
    'currentLocalHour', v_local_hour
  );
END;
$function$;