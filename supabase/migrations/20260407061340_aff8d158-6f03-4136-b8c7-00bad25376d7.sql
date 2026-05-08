
-- 1. Backfill missing profiles from auth.users
INSERT INTO public.profiles (id, email, name, company_id, approved, is_active)
SELECT 
  au.id,
  au.email,
  COALESCE(au.raw_user_meta_data->>'name', split_part(au.email, '@', 1)),
  COALESCE(au.raw_user_meta_data->>'company_id', NULL)::uuid,
  false,
  true
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- 2. Update handle_new_user to also create profile
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Create profile for new user
  INSERT INTO public.profiles (
    id,
    email,
    name,
    company_id,
    approved,
    is_active
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL),
    false,
    true
  )
  ON CONFLICT (id) DO NOTHING;

  -- Insert default notification preferences
  INSERT INTO public.notification_preferences (
    user_id,
    task_completion,
    route_changes,
    system_alerts,
    performance_reports,
    daily_summary
  ) VALUES (
    NEW.id,
    true,
    true,
    true,
    false,
    true
  )
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$function$;

-- 3. Re-attach the trigger to auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
