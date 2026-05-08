
-- Function to check if a user can view a task photo based on company membership
CREATE OR REPLACE FUNCTION public.can_view_task_photo(_user_id uuid, _file_path text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _task_id uuid;
  _task_company_id uuid;
  _user_company_id uuid;
BEGIN
  -- Super admins can view all photos
  IF public.has_role(_user_id, 'super_admin'::app_role) THEN
    RETURN true;
  END IF;

  -- Get user's company
  SELECT company_id INTO _user_company_id
  FROM public.profiles
  WHERE id = _user_id AND is_active = true AND approved = true;

  IF _user_company_id IS NULL THEN
    RETURN false;
  END IF;

  -- Extract task ID from the file path (format: taskId/timestamp-index.jpg)
  -- The first segment before '/' is the task ID
  BEGIN
    _task_id := split_part(_file_path, '/', 1)::uuid;
  EXCEPTION WHEN OTHERS THEN
    RETURN false;
  END;

  -- Check if the task belongs to the user's company
  SELECT company_id INTO _task_company_id
  FROM public.tasks
  WHERE id = _task_id;

  IF _task_company_id IS NULL THEN
    -- Task might have been cleaned up; also check customer_visit_history or allow admins
    RETURN public.is_admin_or_super_admin(_user_id);
  END IF;

  RETURN _task_company_id = _user_company_id;
END;
$$;

-- Drop the old permissive policy
DROP POLICY IF EXISTS "Authenticated users can view task photos from their company" ON storage.objects;

-- Create a new policy that checks company membership
CREATE POLICY "Users can view task photos from their company"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'task-photos'
  AND auth.uid() IS NOT NULL
  AND public.can_view_task_photo(auth.uid(), name)
);
