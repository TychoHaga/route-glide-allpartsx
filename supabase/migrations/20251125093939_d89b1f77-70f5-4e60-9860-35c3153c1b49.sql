-- Trigger to automatically add customer role when customer_users record is created
CREATE OR REPLACE FUNCTION public.add_customer_role_on_user_creation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Add customer role to user_roles table
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'customer'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Create profile if it doesn't exist
  INSERT INTO public.profiles (id, email, name, company_id, approved, is_active)
  VALUES (
    NEW.user_id,
    NEW.email,
    COALESCE((SELECT name FROM auth.users WHERE id = NEW.user_id), split_part(NEW.email, '@', 1)),
    NEW.company_id,
    true, -- Customers are auto-approved
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    company_id = EXCLUDED.company_id,
    approved = true,
    is_active = true;
  
  RETURN NEW;
END;
$$;

-- Create trigger on customer_users table
DROP TRIGGER IF EXISTS on_customer_user_created ON public.customer_users;
CREATE TRIGGER on_customer_user_created
  AFTER INSERT ON public.customer_users
  FOR EACH ROW
  EXECUTE FUNCTION public.add_customer_role_on_user_creation();

-- Fix existing customer users that don't have the customer role
DO $$
DECLARE
  customer_record RECORD;
BEGIN
  FOR customer_record IN 
    SELECT cu.user_id, cu.company_id, cu.email
    FROM public.customer_users cu
    WHERE cu.user_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur 
      WHERE ur.user_id = cu.user_id 
      AND ur.role = 'customer'::public.app_role
    )
  LOOP
    -- Add customer role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (customer_record.user_id, 'customer'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
    
    -- Ensure profile exists and is correct
    INSERT INTO public.profiles (id, email, name, company_id, approved, is_active)
    VALUES (
      customer_record.user_id,
      customer_record.email,
      split_part(customer_record.email, '@', 1),
      customer_record.company_id,
      true,
      true
    )
    ON CONFLICT (id) DO UPDATE SET
      company_id = EXCLUDED.company_id,
      approved = true,
      is_active = true;
  END LOOP;
END $$;