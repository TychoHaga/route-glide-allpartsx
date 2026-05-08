
-- Update profiles table to add approval system
ALTER TABLE public.profiles ADD COLUMN approved BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN approved_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN approved_at TIMESTAMP WITH TIME ZONE;

-- Update RLS policies for better company isolation
DROP POLICY IF EXISTS "Admins can manage company profiles" ON public.profiles;
DROP POLICY IF EXISTS "Super admins can manage all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- New RLS policies for approval system
CREATE POLICY "Super admins can manage all profiles"
  ON public.profiles
  FOR ALL
  USING (get_user_role(auth.uid()) = 'super_admin');

CREATE POLICY "Admins can manage approved profiles in their company"
  ON public.profiles
  FOR ALL
  USING (
    get_user_role(auth.uid()) = 'admin' 
    AND company_id = get_user_company_id(auth.uid())
    AND approved = true
  );

CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update their own basic info"
  ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid() 
    AND company_id = OLD.company_id 
    AND role = OLD.role
    AND approved = OLD.approved
  );

-- Ensure only approved users can access company data
DROP POLICY IF EXISTS "Company members can manage customers" ON public.customers;
CREATE POLICY "Approved company members can manage customers"
  ON public.customers
  FOR ALL
  USING (
    company_id = get_user_company_id(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND approved = true
    )
  );

DROP POLICY IF EXISTS "Company members can manage routes" ON public.routes;
CREATE POLICY "Approved company members can manage routes"
  ON public.routes
  FOR ALL
  USING (
    company_id = get_user_company_id(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND approved = true
    )
  );

DROP POLICY IF EXISTS "Company members can manage tasks" ON public.tasks;
CREATE POLICY "Approved company members can manage tasks"
  ON public.tasks
  FOR ALL
  USING (
    company_id = get_user_company_id(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND approved = true
    )
  );

DROP POLICY IF EXISTS "Company members can manage returns" ON public.returns;
CREATE POLICY "Approved company members can manage returns"
  ON public.returns
  FOR ALL
  USING (
    company_id = get_user_company_id(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND approved = true
    )
  );

-- Update route_customers policy
DROP POLICY IF EXISTS "Company members can manage route customers" ON public.route_customers;
CREATE POLICY "Approved company members can manage route customers"
  ON public.route_customers
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.routes r 
      WHERE r.id = route_customers.route_id 
      AND r.company_id = get_user_company_id(auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND approved = true
      )
    )
  );

-- Create function to approve users
CREATE OR REPLACE FUNCTION public.approve_user(user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only super_admin or admin of same company can approve
  IF get_user_role(auth.uid()) = 'super_admin' OR 
     (get_user_role(auth.uid()) = 'admin' AND 
      get_user_company_id(auth.uid()) = (SELECT company_id FROM profiles WHERE id = user_id)) THEN
    
    UPDATE public.profiles 
    SET 
      approved = true,
      approved_by = auth.uid(),
      approved_at = now()
    WHERE id = user_id;
  ELSE
    RAISE EXCEPTION 'Insufficient permissions to approve user';
  END IF;
END;
$$;
