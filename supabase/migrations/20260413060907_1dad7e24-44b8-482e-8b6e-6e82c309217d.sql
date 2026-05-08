
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  SELECT company_id FROM public.profiles
  WHERE id = user_id
    AND approved = true
    AND is_active = true;
$$;
