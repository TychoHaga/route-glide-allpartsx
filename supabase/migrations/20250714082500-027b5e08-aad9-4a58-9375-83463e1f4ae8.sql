-- First check the current trigger
SELECT trigger_name, event_object_table, action_statement 
FROM information_schema.triggers 
WHERE trigger_name = 'on_auth_user_created';

-- Check the function
\df handle_new_user

-- Check the profiles table constraints
SELECT constraint_name, constraint_type, column_name 
FROM information_schema.table_constraints tc
JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
WHERE tc.table_name = 'profiles';

-- Check auth.users table to see if there are any existing users with these emails
SELECT id, email FROM auth.users WHERE email IN ('super@allparts.nl', 'admin@allparts.nl', 'chauffeur@allparts.nl');