
-- ============================================================
-- FIX 1: Profiles self-update privilege escalation
-- Replace the unrestricted UPDATE policy with one that only
-- allows users to update safe columns (name, phone_number,
-- last_seen_at, onboarding_completed, onboarding_completed_at).
-- Sensitive columns (approved, is_active, company_id, approved_at,
-- approved_by) can only be changed by admins/super_admins.
-- ============================================================

-- Drop the overly permissive self-update policy
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- Create a restricted self-update policy using a trigger to prevent
-- modification of privileged columns
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- If the caller is not an admin/super_admin, prevent changes to privileged columns
  IF NOT public.is_admin_or_super_admin(auth.uid()) THEN
    -- Preserve original values for privileged columns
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

-- Attach the trigger BEFORE UPDATE
DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Re-create the self-update policy (still row-level owner check)
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO public
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ============================================================
-- FIX 2: Tasks broad SELECT policy override
-- Remove the overly permissive "Users can view tasks from their company"
-- and replace with role-scoped policies
-- ============================================================

DROP POLICY IF EXISTS "Users can view tasks from their company" ON public.tasks;

-- Admins can view all tasks in their company
CREATE POLICY "Admins can view company tasks"
  ON public.tasks
  FOR SELECT
  TO public
  USING (
    (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
    AND (
      company_id = get_user_company_id(auth.uid())
      OR has_role(auth.uid(), 'super_admin'::app_role)
    )
  );
