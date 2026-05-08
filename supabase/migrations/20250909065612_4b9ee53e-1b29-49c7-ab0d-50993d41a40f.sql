-- Add temporary note field to routes table
ALTER TABLE public.routes 
ADD COLUMN temporary_note TEXT;