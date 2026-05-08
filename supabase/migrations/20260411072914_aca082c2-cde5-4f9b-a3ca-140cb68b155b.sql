ALTER TABLE public.driver_announcements 
ADD COLUMN target_audience text NOT NULL DEFAULT 'drivers' 
CHECK (target_audience IN ('drivers', 'customers', 'all'));