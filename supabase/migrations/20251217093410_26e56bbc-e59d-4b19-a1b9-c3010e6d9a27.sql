-- Add visible_from column to tasks table for scheduled visibility
ALTER TABLE public.tasks 
ADD COLUMN visible_from timestamp with time zone DEFAULT NULL;

-- Add comment explaining the column
COMMENT ON COLUMN public.tasks.visible_from IS 'When set, the task is only visible to drivers from this timestamp. NULL means immediately visible.';

-- Create index for efficient filtering
CREATE INDEX idx_tasks_visible_from ON public.tasks (visible_from) WHERE visible_from IS NOT NULL;