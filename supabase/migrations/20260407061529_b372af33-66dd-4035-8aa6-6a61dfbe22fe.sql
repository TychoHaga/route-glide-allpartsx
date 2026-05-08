
UPDATE public.profiles 
SET approved = true, approved_at = now()
WHERE id IN (
  '9c85ff7a-3eeb-4a1a-8302-02ad05b48399',
  'e7ab9c5e-3c66-4adb-a006-e2f9e728a795'
);
