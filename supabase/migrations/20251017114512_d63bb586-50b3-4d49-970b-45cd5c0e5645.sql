-- Fix handle_new_user to not use role column in profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role public.app_role;
  v_company_id uuid;
BEGIN
  -- Haal role en company_id op uit metadata
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'driver'::public.app_role);
  v_company_id := COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL);
  
  -- Creëer profile ZONDER role kolom
  INSERT INTO public.profiles (id, email, name, approved, company_id, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    false,
    v_company_id,
    true
  );
  
  -- Voeg role toe aan user_roles tabel
  INSERT INTO public.user_roles (user_id, role, company_id, assigned_at)
  VALUES (
    NEW.id,
    v_role,
    v_company_id,
    now()
  )
  ON CONFLICT (user_id, role) DO NOTHING;
  
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RAISE;
END;
$function$;