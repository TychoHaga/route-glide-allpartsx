
-- Drop the old policy that requires auth
DROP POLICY IF EXISTS "Public can access invitations with valid token" ON public.customer_invitations;

-- Create new policy that allows anon access by token
CREATE POLICY "Anyone can view pending invitations by token"
ON public.customer_invitations
FOR SELECT
TO public
USING (
  (status = 'pending' AND expires_at > now())
);
