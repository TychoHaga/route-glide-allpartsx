-- Check for existing users with demo emails
SELECT id, email FROM auth.users WHERE email IN ('super@allparts.nl', 'admin@allparts.nl', 'chauffeur@allparts.nl');

-- Check the profiles table structure
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'profiles' AND table_schema = 'public';

-- Check if the handle_new_user trigger exists
SELECT trigger_name, event_object_table, action_statement 
FROM information_schema.triggers 
WHERE trigger_name = 'on_auth_user_created';