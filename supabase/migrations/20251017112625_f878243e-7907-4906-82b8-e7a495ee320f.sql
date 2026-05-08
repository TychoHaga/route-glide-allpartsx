-- Ensure FK cascades and super admins can delete dependent rows
-- 1) Fix FK to cascade on profiles deletion
ALTER TABLE public.notification_preferences
  DROP CONSTRAINT IF EXISTS notification_preferences_user_id_fkey;
ALTER TABLE public.notification_preferences
  ADD CONSTRAINT notification_preferences_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 2) RLS policy so cascaded delete is allowed for super admins
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename = 'notification_preferences' 
      AND policyname = 'Super admins can manage all notification preferences'
  ) THEN
    CREATE POLICY "Super admins can manage all notification preferences"
    ON public.notification_preferences
    FOR ALL
    USING (get_user_role(auth.uid()) = 'super_admin'::user_role)
    WITH CHECK (get_user_role(auth.uid()) = 'super_admin'::user_role);
  END IF;
END $$;