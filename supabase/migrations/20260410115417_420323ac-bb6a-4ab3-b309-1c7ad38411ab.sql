-- 1) Drop the old permissive storage policy
DROP POLICY IF EXISTS "Anyone can view task photos" ON storage.objects;

-- 2) Drop the old invitations policy
DROP POLICY IF EXISTS "Anyone can view pending invitations by token" ON public.customer_invitations;

-- 3) Fix realtime policy
DROP POLICY IF EXISTS "Users receive realtime for own company" ON realtime.messages;
CREATE POLICY "Users receive realtime for own company"
ON realtime.messages FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.is_active = true
    AND p.company_id IS NOT NULL
  )
);

-- 4) Fix weather_data — restrict to authenticated only (no company_id column exists)
DROP POLICY IF EXISTS "Company members can view weather data" ON public.weather_data;
DROP POLICY IF EXISTS "Anyone can view weather data" ON public.weather_data;
CREATE POLICY "Authenticated users can view weather data"
ON public.weather_data FOR SELECT TO authenticated
USING (true);