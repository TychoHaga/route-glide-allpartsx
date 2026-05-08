-- Step 1: Drop the old policy that depends on role column
DROP POLICY IF EXISTS "Allow profile creation during user registration" ON public.profiles;

-- Step 2: Create updated policy without role column dependency
CREATE POLICY "Allow profile creation during user registration"
ON public.profiles
FOR INSERT
WITH CHECK (
  id = auth.uid() 
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid()
  )
  AND approved = false
);

-- Step 3: Now we can safely drop the role column
ALTER TABLE public.profiles DROP COLUMN IF EXISTS role;

-- Add comment to document the change
COMMENT ON TABLE public.profiles IS 'User profile information. Roles are managed in user_roles table for enhanced security.';
