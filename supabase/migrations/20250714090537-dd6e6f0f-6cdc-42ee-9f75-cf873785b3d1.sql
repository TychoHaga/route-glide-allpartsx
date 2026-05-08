-- Add the missing approved column to profiles table
ALTER TABLE public.profiles ADD COLUMN approved boolean DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN approved_by uuid REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN approved_at timestamp with time zone;

-- Create the handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, approved, company_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'driver'),
    false, -- New users require approval
    COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL)
  );
  RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();