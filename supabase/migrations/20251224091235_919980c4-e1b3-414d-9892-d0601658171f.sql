-- Fix the add_customer_role_on_user_creation trigger to correctly get name from auth.users metadata
CREATE OR REPLACE FUNCTION public.add_customer_role_on_user_creation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Add customer role to user_roles table
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'customer'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Create profile if it doesn't exist
  -- Note: auth.users stores name in raw_user_meta_data, not a 'name' column
  INSERT INTO public.profiles (id, email, name, company_id, approved, is_active)
  VALUES (
    NEW.user_id,
    NEW.email,
    COALESCE(
      (SELECT raw_user_meta_data->>'name' FROM auth.users WHERE id = NEW.user_id), 
      split_part(NEW.email, '@', 1)
    ),
    NEW.company_id,
    true, -- Customers are auto-approved
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    company_id = EXCLUDED.company_id,
    approved = true,
    is_active = true;
  
  RETURN NEW;
END;
$function$;