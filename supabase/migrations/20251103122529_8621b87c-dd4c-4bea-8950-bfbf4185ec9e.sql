-- Make task-photos bucket public so photos are accessible
UPDATE storage.buckets 
SET public = true 
WHERE id = 'task-photos';