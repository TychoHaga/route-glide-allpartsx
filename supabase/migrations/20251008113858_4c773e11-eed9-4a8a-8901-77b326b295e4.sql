-- Promote a user to super_admin by email (idempotent)
DO $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Find user id by email (case-insensitive)
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower('tychogeerts@icloud.com')
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User with email % not found', 'tychogeerts@icloud.com';
  END IF;

  -- Approve and activate profile to avoid policy blocks
  UPDATE public.profiles
  SET approved = true,
      approved_at = COALESCE(approved_at, now()),
      is_active = true,
      updated_at = now()
  WHERE id = v_user_id;

  -- Grant super_admin role (safe if already present)
  INSERT INTO public.user_roles (user_id, role, company_id, assigned_at, assigned_by)
  VALUES (v_user_id, 'super_admin'::public.app_role, NULL, now(), v_user_id)
  ON CONFLICT (user_id, role) DO NOTHING;
END $$;