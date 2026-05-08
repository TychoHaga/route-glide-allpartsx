
ALTER TABLE public.feedback
ADD COLUMN reply TEXT,
ADD COLUMN replied_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN replied_by UUID REFERENCES public.profiles(id);
