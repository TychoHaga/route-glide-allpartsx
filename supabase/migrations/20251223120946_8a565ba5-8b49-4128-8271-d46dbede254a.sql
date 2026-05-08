-- Create shared_account_drivers table for storing driver names per shared account
CREATE TABLE public.shared_account_drivers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  driver_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add driver_name column to time_entries to track which driver worked
ALTER TABLE public.time_entries ADD COLUMN driver_name TEXT;

-- Enable RLS on shared_account_drivers
ALTER TABLE public.shared_account_drivers ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own shared account drivers
CREATE POLICY "Users can view their own shared drivers"
ON public.shared_account_drivers
FOR SELECT
USING (
  account_id = auth.uid() OR
  (has_role(auth.uid(), 'admin'::app_role) AND company_id = get_user_company_id(auth.uid())) OR
  has_role(auth.uid(), 'super_admin'::app_role)
);

-- Policy: Admins can manage shared account drivers
CREATE POLICY "Admins can manage shared account drivers"
ON public.shared_account_drivers
FOR ALL
USING (
  (has_role(auth.uid(), 'admin'::app_role) AND company_id = get_user_company_id(auth.uid())) OR
  has_role(auth.uid(), 'super_admin'::app_role)
);

-- Add trigger for updated_at
CREATE TRIGGER update_shared_account_drivers_updated_at
  BEFORE UPDATE ON public.shared_account_drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_shared_account_drivers_account_id ON public.shared_account_drivers(account_id);
CREATE INDEX idx_shared_account_drivers_company_id ON public.shared_account_drivers(company_id);