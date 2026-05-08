
-- Create a SQL function that does the cleanup directly (no edge function needed)
CREATE OR REPLACE FUNCTION public.cleanup_completed_tasks_sql()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_local_hour integer;
  v_deleted_count integer := 0;
  v_removed_customers integer := 0;
  v_removed_suppliers integer := 0;
  v_task record;
  v_customer_pairs text[];
  v_supplier_pairs text[];
  v_pair text;
  v_route_id uuid;
  v_entity_id uuid;
BEGIN
  -- Get current hour in Amsterdam timezone
  v_local_hour := EXTRACT(HOUR FROM (now() AT TIME ZONE 'Europe/Amsterdam'));
  
  -- Only run after 18:00
  IF v_local_hour < 18 THEN
    RETURN jsonb_build_object(
      'success', true,
      'skipped', true,
      'reason', 'Before 18:00 Amsterdam time',
      'currentLocalHour', v_local_hour
    );
  END IF;

  -- Collect unique route_id:customer_id pairs from completed tasks
  -- Remove route_customers for completed customer tasks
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
    RETURNING rc.customer_id
  )
  SELECT COUNT(*) INTO v_removed_customers FROM deleted_rc;

  -- Remove route_suppliers for completed supplier tasks (except those with active recurring schedules)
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
    RETURNING rs.supplier_id
  )
  SELECT COUNT(*) INTO v_removed_suppliers FROM deleted_rs;

  -- Delete all completed tasks
  WITH deleted_tasks AS (
    DELETE FROM tasks
    WHERE status = 'completed'
      AND completed_at IS NOT NULL
    RETURNING id
  )
  SELECT COUNT(*) INTO v_deleted_count FROM deleted_tasks;

  RAISE LOG 'Cleanup: deleted % tasks, removed % route_customers, % route_suppliers',
    v_deleted_count, v_removed_customers, v_removed_suppliers;

  RETURN jsonb_build_object(
    'success', true,
    'deletedCount', v_deleted_count,
    'removedCustomers', v_removed_customers,
    'removedSuppliers', v_removed_suppliers,
    'currentLocalHour', v_local_hour
  );
END;
$$;
