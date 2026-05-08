-- 1. Re-attach the prevent_profile_privilege_escalation trigger to profiles table
DROP TRIGGER IF EXISTS prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 2. Prevent customer_users from changing customer_id or company_id via self-update
CREATE OR REPLACE FUNCTION public.prevent_customer_user_impersonation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_admin_or_super_admin(auth.uid()) THEN
    NEW.customer_id := OLD.customer_id;
    NEW.company_id := OLD.company_id;
    NEW.user_id := OLD.user_id;
    NEW.email := OLD.email;
    NEW.invited_by := OLD.invited_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_customer_user_impersonation ON public.customer_users;
CREATE TRIGGER prevent_customer_user_impersonation
  BEFORE UPDATE ON public.customer_users
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_customer_user_impersonation();