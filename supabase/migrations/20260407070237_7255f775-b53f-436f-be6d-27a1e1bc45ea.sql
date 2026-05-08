CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin_or_super_admin(auth.uid()) THEN
    NEW.approved := OLD.approved;
    NEW.is_active := OLD.is_active;
    NEW.company_id := OLD.company_id;
    NEW.approved_at := OLD.approved_at;
    NEW.approved_by := OLD.approved_by;
    NEW.email := OLD.email;
  END IF;

  RETURN NEW;
END;
$$;

UPDATE public.profiles
SET approved = true,
    approved_at = COALESCE(approved_at, now())
WHERE id IN (
  '9c85ff7a-3eeb-4a1a-8302-02ad05b48399',
  'e7ab9c5e-3c66-4adb-a006-e2f9e728a795'
)
AND approved IS DISTINCT FROM true;