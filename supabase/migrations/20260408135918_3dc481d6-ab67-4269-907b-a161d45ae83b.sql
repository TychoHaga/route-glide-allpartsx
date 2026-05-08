
-- Make bucket public so photo URLs work
UPDATE storage.buckets SET public = true WHERE id = 'task-photos';

-- Drop broken policies
DROP POLICY IF EXISTS "Company members can view task photos" ON storage.objects;
DROP POLICY IF EXISTS "Drivers can upload task photos" ON storage.objects;
DROP POLICY IF EXISTS "Scoped task photo delete" ON storage.objects;
DROP POLICY IF EXISTS "Scoped task photo update" ON storage.objects;

-- Public read for task-photos (bucket is public)
CREATE POLICY "Anyone can view task photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'task-photos');

-- Authenticated users can upload to task-photos if they are assigned to the route of that task
CREATE POLICY "Drivers can upload task photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'task-photos'
  AND auth.role() = 'authenticated'
  AND EXISTS (
    SELECT 1 FROM public.tasks t
    JOIN public.routes r ON t.route_id = r.id
    WHERE (t.id)::text = (storage.foldername(name))[1]
      AND (
        r.assigned_driver_id = auth.uid()
        OR t.assigned_driver_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.daily_driver_assignments dda
          WHERE dda.route_id = r.id
            AND dda.assigned_driver_id = auth.uid()
            AND dda.assignment_date = CURRENT_DATE
        )
      )
  )
);

-- Admins can delete task photos
CREATE POLICY "Admins can delete task photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'task-photos'
  AND public.is_admin_or_super_admin(auth.uid())
);
