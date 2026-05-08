CREATE OR REPLACE FUNCTION public.auto_create_supplier_tasks_sql()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_today_dow integer;
  v_today_date date;
  v_schedule record;
  v_tasks_created integer := 0;
  v_errors text[] := '{}';
  v_schedule_count integer := 0;
  v_driver_id uuid;
BEGIN
  v_today_date := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
  v_today_dow := EXTRACT(DOW FROM (now() AT TIME ZONE 'Europe/Amsterdam'));

  FOR v_schedule IN
    SELECT *
    FROM supplier_recurring_schedules
    WHERE is_active = true
      AND start_date <= v_today_date
      AND (end_date IS NULL OR end_date >= v_today_date)
      AND days_of_week @> ARRAY[v_today_dow]::integer[]
  LOOP
    v_schedule_count := v_schedule_count + 1;

    -- Ensure supplier is linked to route
    IF v_schedule.supplier_id IS NOT NULL THEN
      INSERT INTO route_suppliers (route_id, supplier_id)
      VALUES (v_schedule.route_id, v_schedule.supplier_id)
      ON CONFLICT (route_id, supplier_id) DO NOTHING;
    END IF;

    -- Skip if there's already a pending task for this supplier on this route
    -- (regardless of when it was created — prevents duplicates from previous days)
    IF EXISTS (
      SELECT 1 FROM tasks
      WHERE company_id = v_schedule.company_id
        AND route_id = v_schedule.route_id
        AND supplier_id = v_schedule.supplier_id
        AND status = 'pending'
        AND COALESCE(is_note, false) = false
    ) THEN
      CONTINUE;
    END IF;

    -- Skip if a task was already completed today (avoid recreate after completion)
    IF EXISTS (
      SELECT 1 FROM tasks
      WHERE company_id = v_schedule.company_id
        AND route_id = v_schedule.route_id
        AND supplier_id = v_schedule.supplier_id
        AND status = 'completed'
        AND completed_at >= v_today_date::timestamp AT TIME ZONE 'Europe/Amsterdam'
        AND completed_at < (v_today_date + 1)::timestamp AT TIME ZONE 'Europe/Amsterdam'
    ) THEN
      CONTINUE;
    END IF;

    -- Determine the effective driver: daily assignment first, then route default
    SELECT dda.assigned_driver_id INTO v_driver_id
    FROM daily_driver_assignments dda
    WHERE dda.route_id = v_schedule.route_id
      AND dda.assignment_date = v_today_date
    LIMIT 1;

    IF v_driver_id IS NULL THEN
      SELECT r.assigned_driver_id INTO v_driver_id
      FROM routes r
      WHERE r.id = v_schedule.route_id;
    END IF;

    -- Create the task with assigned_driver_id
    INSERT INTO tasks (company_id, route_id, supplier_id, assigned_driver_id, notes, status, created_at)
    VALUES (
      v_schedule.company_id,
      v_schedule.route_id,
      v_schedule.supplier_id,
      v_driver_id,
      '🚛 Automatische leverancier pickup' || chr(10) ||
      '⏰ Geplande tijd: ' || COALESCE(v_schedule.pickup_time::text, 'Niet gespecificeerd') ||
      CASE WHEN v_schedule.notes IS NOT NULL THEN chr(10) || '📝 Notities: ' || v_schedule.notes ELSE '' END,
      'pending',
      now()
    );

    v_tasks_created := v_tasks_created + 1;
  END LOOP;

  RAISE LOG 'Auto-create supplier tasks: % schedules processed, % tasks created', v_schedule_count, v_tasks_created;

  RETURN jsonb_build_object(
    'success', true,
    'tasksCreated', v_tasks_created,
    'processedSchedules', v_schedule_count,
    'date', v_today_date
  );
END;
$function$;