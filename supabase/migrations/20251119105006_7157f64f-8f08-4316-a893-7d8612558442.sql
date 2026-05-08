-- Fix notification preferences foreign key issue by creating proper trigger

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- Create function to handle new user profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert default notification preferences for new user
  INSERT INTO public.notification_preferences (
    user_id,
    task_completion,
    route_changes,
    system_alerts,
    performance_reports,
    daily_summary
  ) VALUES (
    NEW.id,
    true,  -- task_completion
    true,  -- route_changes
    true,  -- system_alerts
    false, -- performance_reports
    true   -- daily_summary
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Create trigger on profiles table to auto-create notification preferences
DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill notification preferences for existing users without them
INSERT INTO public.notification_preferences (
  user_id,
  task_completion,
  route_changes,
  system_alerts,
  performance_reports,
  daily_summary
)
SELECT 
  p.id,
  true,  -- task_completion
  true,  -- route_changes  
  true,  -- system_alerts
  false, -- performance_reports
  true   -- daily_summary
FROM public.profiles p
LEFT JOIN public.notification_preferences np ON np.user_id = p.id
WHERE np.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;

COMMENT ON FUNCTION public.handle_new_user() IS 'Automatically creates default notification preferences when a new user profile is created';