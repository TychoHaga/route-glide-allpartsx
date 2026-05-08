-- Maak de task-photos storage bucket aan
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-photos',
  'task-photos',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
);

-- RLS Policy: Chauffeurs kunnen foto's uploaden voor hun eigen taken
CREATE POLICY "Drivers can upload task photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'task-photos'
  AND auth.role() = 'authenticated'
  AND (
    EXISTS (
      SELECT 1 FROM tasks t
      JOIN routes r ON t.route_id = r.id
      WHERE t.id::text = (storage.foldername(name))[1]
      AND (
        r.assigned_driver_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM daily_driver_assignments dda
          WHERE dda.route_id = r.id
          AND dda.assigned_driver_id = auth.uid()
          AND dda.assignment_date = CURRENT_DATE
        )
      )
    )
  )
);

-- RLS Policy: Bedrijfsleden kunnen foto's bekijken
CREATE POLICY "Company members can view task photos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'task-photos'
  AND (
    public.has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM tasks t
      JOIN routes r ON t.route_id = r.id
      WHERE t.id::text = (storage.foldername(name))[1]
      AND r.company_id = public.get_user_company_id(auth.uid())
    )
  )
);

-- RLS Policy: Admins kunnen foto's verwijderen
CREATE POLICY "Admins can delete task photos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'task-photos'
  AND (
    public.has_role(auth.uid(), 'super_admin'::app_role)
    OR (
      public.has_role(auth.uid(), 'admin'::app_role)
      AND EXISTS (
        SELECT 1 FROM tasks t
        JOIN routes r ON t.route_id = r.id
        WHERE t.id::text = (storage.foldername(name))[1]
        AND r.company_id = public.get_user_company_id(auth.uid())
      )
    )
  )
);