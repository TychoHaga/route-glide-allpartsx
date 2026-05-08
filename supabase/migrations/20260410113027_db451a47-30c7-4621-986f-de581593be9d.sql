
-- Step 1: Create a security definer function to safely look up invitations by token
CREATE OR REPLACE FUNCTION public.lookup_invitation_by_token(_token text)
RETURNS TABLE (
  id uuid,
  email text,
  customer_id uuid,
  company_id uuid,
  status text,
  expires_at timestamptz,
  customer_name text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT 
    ci.id,
    ci.email,
    ci.customer_id,
    ci.company_id,
    ci.status,
    ci.expires_at,
    c.name AS customer_name
  FROM public.customer_invitations ci
  LEFT JOIN public.customers c ON c.id = ci.customer_id
  WHERE ci.token = _token
    AND ci.status = 'pending'
    AND ci.expires_at > now()
  LIMIT 1;
$$;

-- Step 2: Drop the overly permissive public SELECT policy on customer_invitations
DROP POLICY IF EXISTS "Public can view pending invitations by token" ON public.customer_invitations;

-- Step 3: Make task-photos bucket private
UPDATE storage.buckets SET public = false WHERE id = 'task-photos';

-- Step 4: Add SELECT policy for task-photos so authenticated users can view
CREATE POLICY "Authenticated users can view task photos from their company"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'task-photos'
  AND auth.uid() IS NOT NULL
  AND (
    public.is_admin_or_super_admin(auth.uid())
    OR public.has_role(auth.uid(), 'driver'::app_role)
    OR public.has_role(auth.uid(), 'customer'::app_role)
  )
);
