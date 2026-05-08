-- Delete existing demo users from auth.users if they exist
DELETE FROM auth.users WHERE email IN ('super@allparts.nl', 'admin@allparts.nl', 'chauffeur@allparts.nl');

-- Update the handle_new_user function to set approved to false by default
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, approved)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'driver'),
    false -- New users require approval
  );
  RETURN NEW;
END;
$$;