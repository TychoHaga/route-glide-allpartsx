
-- Create a trigger to prevent non-admin users from modifying financial/privileged columns on time_entries
CREATE OR REPLACE FUNCTION public.prevent_time_entry_financial_manipulation()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
BEGIN
  -- If the caller is not an admin/super_admin, preserve financial/privileged columns
  IF NOT public.is_admin_or_super_admin(auth.uid()) THEN
    NEW.hourly_rate := OLD.hourly_rate;
    NEW.is_overtime := OLD.is_overtime;
    NEW.is_weekend := OLD.is_weekend;
    NEW.company_id := OLD.company_id;
    NEW.approved_at := OLD.approved_at;
    NEW.approved_by := OLD.approved_by;
    NEW.status := CASE
      -- Allow drivers to change status from 'active' to 'completed' only
      WHEN OLD.status = 'active' AND NEW.status = 'completed' THEN NEW.status
      ELSE OLD.status
    END;
  END IF;
  RETURN NEW;
END;
$$;

-- Attach trigger to time_entries table
CREATE TRIGGER prevent_time_entry_financial_manipulation
  BEFORE UPDATE ON public.time_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_time_entry_financial_manipulation();
