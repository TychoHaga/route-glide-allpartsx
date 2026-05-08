-- Add RLS policies for task-photos bucket so photos are accessible

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Anyone can view task photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload task photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own task photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own task photos" ON storage.objects;

-- Create new policies
CREATE POLICY "Anyone can view task photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'task-photos');

CREATE POLICY "Authenticated users can upload task photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'task-photos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Users can update their own task photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'task-photos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Users can delete their own task photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'task-photos' AND auth.uid() IS NOT NULL);