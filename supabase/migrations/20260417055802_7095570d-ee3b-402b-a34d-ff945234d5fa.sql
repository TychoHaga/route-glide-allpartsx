CREATE POLICY "Authorized users can update task photos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'task-photos'
  AND public.can_upload_task_photo(auth.uid(), name)
)
WITH CHECK (
  bucket_id = 'task-photos'
  AND public.can_upload_task_photo(auth.uid(), name)
);