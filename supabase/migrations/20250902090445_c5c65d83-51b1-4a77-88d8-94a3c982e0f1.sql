-- Create company registrations table for new company signups
CREATE TABLE public.company_registrations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  company_address TEXT,
  number_of_drivers INTEGER,
  additional_info TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_by UUID,
  processed_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT
);

-- Enable RLS
ALTER TABLE public.company_registrations ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Super admins can manage all company registrations" 
ON public.company_registrations 
FOR ALL 
USING (get_user_role(auth.uid()) = 'super_admin');

-- Allow anonymous users to insert new registrations
CREATE POLICY "Anyone can create company registration" 
ON public.company_registrations 
FOR INSERT 
TO anon
WITH CHECK (true);

-- Create trigger for updated_at
CREATE TRIGGER update_company_registrations_updated_at
BEFORE UPDATE ON public.company_registrations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();