
-- 1. Update auto_create_supplier_tasks_sql to set assigned_driver_id
CREATE OR REPLACE FUNCTION public.auto_create_supplier_tasks_sql()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

    -- Skip if task already exists today
    IF EXISTS (
      SELECT 1 FROM tasks
      WHERE company_id = v_schedule.company_id
        AND route_id = v_schedule.route_id
        AND supplier_id = v_schedule.supplier_id
        AND created_at >= v_today_date::timestamp AT TIME ZONE 'Europe/Amsterdam'
        AND created_at < (v_today_date + 1)::timestamp AT TIME ZONE 'Europe/Amsterdam'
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
$$;

-- 2. Update create_task_for_customer trigger to also create driver_customer_access
CREATE OR REPLACE FUNCTION public.create_task_for_customer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid;
  v_driver_id uuid;
  v_today date;
BEGIN
  v_today := (now() AT TIME ZONE 'Europe/Amsterdam')::date;

  -- Get company_id and default driver from route
  SELECT r.company_id, r.assigned_driver_id
  INTO v_company_id, v_driver_id
  FROM routes r WHERE r.id = NEW.route_id;

  -- Check for daily driver assignment override
  IF v_driver_id IS NULL OR EXISTS (
    SELECT 1 FROM daily_driver_assignments dda
    WHERE dda.route_id = NEW.route_id AND dda.assignment_date = v_today
  ) THEN
    SELECT dda.assigned_driver_id INTO v_driver_id
    FROM daily_driver_assignments dda
    WHERE dda.route_id = NEW.route_id AND dda.assignment_date = v_today
    LIMIT 1;
  END IF;

  -- Create task if not exists
  INSERT INTO tasks (company_id, route_id, customer_id, assigned_driver_id, status)
  SELECT v_company_id, NEW.route_id, NEW.customer_id, v_driver_id, 'pending'
  WHERE NOT EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.route_id = NEW.route_id
      AND t.customer_id = NEW.customer_id
      AND t.status = 'pending'
  );

  -- Create driver_customer_access so the driver can see the task via RLS
  IF v_driver_id IS NOT NULL AND v_company_id IS NOT NULL THEN
    INSERT INTO driver_customer_access (driver_id, customer_id, company_id)
    VALUES (v_driver_id, NEW.customer_id, v_company_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
