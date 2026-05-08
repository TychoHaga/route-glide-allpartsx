-- Fix company_registrations INSERT policy: add basic input validation instead of WITH CHECK (true)
DROP POLICY IF EXISTS "Anyone can create company registration" ON public.company_registrations;
CREATE POLICY "Anyone can create company registration" ON public.company_registrations
  FOR INSERT TO anon
  WITH CHECK (
    company_name IS NOT NULL AND length(trim(company_name)) > 0
    AND contact_email IS NOT NULL AND length(trim(contact_email)) > 3
    AND contact_name IS NOT NULL AND length(trim(contact_name)) > 0
    AND status = 'pending'
  );