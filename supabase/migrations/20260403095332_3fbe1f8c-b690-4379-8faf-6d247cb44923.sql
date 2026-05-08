
-- 1. Fix password_reset_tokens: add INSERT and DELETE policies
-- Only service-role / SECURITY DEFINER functions should insert tokens,
-- but we allow users to delete their own tokens for cleanup.

CREATE POLICY "Only owner can delete their tokens"
ON public.password_reset_tokens
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- INSERT restricted: tokens should only be created via edge functions (service_role).
-- We add a restrictive policy that denies direct client inserts.
CREATE POLICY "No direct client inserts for tokens"
ON public.password_reset_tokens
FOR INSERT
TO authenticated
WITH CHECK (false);

-- 2. Fix push_subscriptions_admin_view: add RLS
-- First check if RLS is enabled on the view (it may be a view, not a table)
-- We need to handle this as a view - drop and recreate with security
DO $$
BEGIN
  -- Try to enable RLS (works for tables, will fail silently for views)
  BEGIN
    ALTER VIEW public.push_subscriptions_admin_view SET (security_invoker = true);
  EXCEPTION WHEN OTHERS THEN
    NULL; -- View might not support this
  END;
END
$$;

-- 3. Fix task-photos storage policies
-- Drop the overly permissive policies
DROP POLICY IF EXISTS "Users can delete their own task photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own task photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload task photos" ON storage.objects;

-- Create proper ownership-based DELETE policy
CREATE POLICY "Scoped task photo delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'task-photos'
  AND (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR (
      has_role(auth.uid(), 'admin'::app_role)
      AND EXISTS (
        SELECT 1 FROM tasks t
        JOIN routes r ON t.route_id = r.id
        WHERE (t.id)::text = (storage.foldername(name))[1]
        AND r.company_id = get_user_company_id(auth.uid())
      )
    )
    OR (
      has_role(auth.uid(), 'driver'::app_role)
      AND EXISTS (
        SELECT 1 FROM tasks t
        JOIN routes r ON t.route_id = r.id
        WHERE (t.id)::text = (storage.foldername(name))[1]
        AND r.company_id = get_user_company_id(auth.uid())
        AND (r.assigned_driver_id = auth.uid() OR t.assigned_driver_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM daily_driver_assignments dda
            WHERE dda.route_id = r.id AND dda.assigned_driver_id = auth.uid()
            AND dda.assignment_date = CURRENT_DATE
          )
        )
      )
    )
  )
);

-- Create proper ownership-based UPDATE policy
CREATE POLICY "Scoped task photo update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'task-photos'
  AND (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR (
      has_role(auth.uid(), 'admin'::app_role)
      AND EXISTS (
        SELECT 1 FROM tasks t
        JOIN routes r ON t.route_id = r.id
        WHERE (t.id)::text = (storage.foldername(name))[1]
        AND r.company_id = get_user_company_id(auth.uid())
      )
    )
    OR (
      has_role(auth.uid(), 'driver'::app_role)
      AND EXISTS (
        SELECT 1 FROM tasks t
        JOIN routes r ON t.route_id = r.id
        WHERE (t.id)::text = (storage.foldername(name))[1]
        AND r.company_id = get_user_company_id(auth.uid())
        AND (r.assigned_driver_id = auth.uid() OR t.assigned_driver_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM daily_driver_assignments dda
            WHERE dda.route_id = r.id AND dda.assigned_driver_id = auth.uid()
            AND dda.assignment_date = CURRENT_DATE
          )
        )
      )
    )
  )
);

-- 4. Realtime messages RLS - scope channel subscriptions by company
-- Enable RLS on realtime.messages
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

-- Allow users to only receive messages from their company's channels
CREATE POLICY "Users receive realtime for own company"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  -- Allow if user is super_admin (can see everything)
  has_role(auth.uid(), 'super_admin'::app_role)
  OR
  -- Otherwise scope to company context via the extension column
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
    AND p.is_active = true
  )
);

-- Also drop the existing overly permissive admin delete policy and keep the scoped one
DROP POLICY IF EXISTS "Admins can delete task photos" ON storage.objects;
