
-- 1. Block all UPDATEs on password_reset_tokens
CREATE POLICY "No updates on reset tokens"
ON public.password_reset_tokens
FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

-- 2. Fix driver_announcements: restrict manage to admins with company scoping
DROP POLICY IF EXISTS "Admins can manage announcements" ON public.driver_announcements;

CREATE POLICY "Admins can manage announcements"
ON public.driver_announcements
FOR ALL
TO authenticated
USING (
  public.is_admin_or_super_admin(auth.uid())
  AND (
    public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR company_id = public.get_user_company_id(auth.uid())
  )
)
WITH CHECK (
  public.is_admin_or_super_admin(auth.uid())
  AND (
    public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR company_id = public.get_user_company_id(auth.uid())
  )
);

-- 3. Harden can_upload_task_photo to verify route assignment for drivers
CREATE OR REPLACE FUNCTION public.can_upload_task_photo(_user_id uuid, _file_path text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _task_id uuid;
  _task_route_id uuid;
BEGIN
  -- Super admins and admins can always upload
  IF public.is_admin_or_super_admin(_user_id) THEN
    RETURN true;
  END IF;

  -- Balie can upload
  IF public.has_role(_user_id, 'balie'::app_role) THEN
    RETURN true;
  END IF;

  -- Drivers must be assigned to the task's route
  IF public.has_role(_user_id, 'driver'::app_role) THEN
    -- Extract task_id from file path (format: YYYY/MM/taskId-timestamp.jpg or taskId/...)
    BEGIN
      -- Try extracting UUID from the path: look for a UUID pattern
      _task_id := (regexp_match(_file_path, '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'))[1]::uuid;
    EXCEPTION WHEN OTHERS THEN
      -- If no valid UUID found, deny
      RETURN false;
    END;

    IF _task_id IS NULL THEN
      RETURN false;
    END IF;

    -- Get the route_id for this task
    SELECT route_id INTO _task_route_id
    FROM public.tasks
    WHERE id = _task_id;

    IF _task_route_id IS NULL THEN
      RETURN false;
    END IF;

    -- Check driver is assigned to this route
    RETURN public.is_driver_assigned_to_route(_user_id, _task_route_id);
  END IF;

  RETURN false;
END;
$$;
