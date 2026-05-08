
-- Fix: Voeg updated_at kolom toe aan customer_invitations
ALTER TABLE public.customer_invitations 
ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone NOT NULL DEFAULT now();

-- Maak customer_users records aan voor bestaande customer accounts
INSERT INTO public.customer_users (
  customer_id, 
  company_id, 
  email, 
  user_id, 
  invited_by, 
  invited_at, 
  accepted_at, 
  is_active
)
SELECT DISTINCT ON (au.id, ci.customer_id)
  ci.customer_id,
  ci.company_id,
  au.email,
  au.id as user_id,
  ci.invited_by,
  ci.created_at as invited_at,
  COALESCE(ci.accepted_at, now()) as accepted_at,
  true as is_active
FROM auth.users au
JOIN public.customer_invitations ci ON ci.email = au.email
WHERE au.raw_user_meta_data->>'role' = 'customer'
  AND NOT EXISTS (
    SELECT 1 
    FROM public.customer_users cu 
    WHERE cu.user_id = au.id 
      AND cu.customer_id = ci.customer_id
  )
ORDER BY au.id, ci.customer_id, ci.created_at DESC;

-- Update invitation status naar accepted
UPDATE public.customer_invitations
SET 
  status = 'accepted',
  accepted_at = COALESCE(accepted_at, now())
WHERE email IN (
  SELECT email 
  FROM auth.users 
  WHERE raw_user_meta_data->>'role' = 'customer'
)
AND status = 'pending';
