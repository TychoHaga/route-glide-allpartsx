-- Fix RLS policies for driver_customer_access table
-- Add explicit INSERT policy with WITH CHECK for admins and super_admins
CREATE POLICY "Admins insert customer access"
ON public.driver_customer_access
FOR INSERT
WITH CHECK (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
);

-- Add UPDATE policy with WITH CHECK for data integrity
CREATE POLICY "Admins update customer access"
ON public.driver_customer_access
FOR UPDATE
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
)
WITH CHECK (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
);