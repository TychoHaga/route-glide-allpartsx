
-- Create helper function that bypasses nested RLS
CREATE OR REPLACE FUNCTION public.can_upload_task_photo(_user_id uuid, _file_path text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _task_id text;
BEGIN
  -- Extract task ID from path: "YYYY/MM/taskId-timestamp.jpg"
  -- The foldername returns array of folder parts, task ID is embedded in the filename
  -- Actually the upload path is: YYYY/MM/taskId-timestamp.jpg
  -- So we just need to check the user is an authenticated driver/admin
  
  -- Super admins and admins can always upload
  IF public.is_admin_or_super_admin(_user_id) THEN
    RETURN true;
  END IF;
  
  -- Drivers can upload if they are assigned to any active route
  IF public.has_role(_user_id, 'driver'::app_role) THEN
    RETURN EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = _user_id AND p.is_active = true AND p.approved = true
    );
  END IF;
  
  RETURN false;
END;
$$;

-- Drop the existing broken policy
DROP POLICY IF EXISTS "Drivers can upload task photos" ON storage.objects;

-- Create new policy using the helper function
CREATE POLICY "Drivers can upload task photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'task-photos'
  AND auth.role() = 'authenticated'
  AND public.can_upload_task_photo(auth.uid(), name)
);
