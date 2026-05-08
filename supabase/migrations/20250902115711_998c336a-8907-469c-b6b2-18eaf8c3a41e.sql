-- Create company_feature_settings table for multi-tenant feature configuration
CREATE TABLE public.company_feature_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  photo_required_on_delivery BOOLEAN NOT NULL DEFAULT false,
  returns_enabled BOOLEAN NOT NULL DEFAULT true,
  live_location_enabled BOOLEAN NOT NULL DEFAULT true,
  location_update_interval INTEGER NOT NULL DEFAULT 30,
  auto_time_tracking_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure one settings record per company
  CONSTRAINT unique_company_settings UNIQUE (company_id)
);

-- Enable Row Level Security
ALTER TABLE public.company_feature_settings ENABLE ROW LEVEL SECURITY;

-- Company members can view their own company settings
CREATE POLICY "Company members can view their own company settings" 
ON public.company_feature_settings 
FOR SELECT 
USING (company_id = get_user_company_id(auth.uid()));

-- Admins can manage company feature settings
CREATE POLICY "Admins can manage company feature settings" 
ON public.company_feature_settings 
FOR ALL 
USING (
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])) 
  AND (
    (company_id = get_user_company_id(auth.uid())) 
    OR (get_user_role(auth.uid()) = 'super_admin'::user_role)
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_company_feature_settings_updated_at
BEFORE UPDATE ON public.company_feature_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings for existing companies
INSERT INTO public.company_feature_settings (company_id)
SELECT id FROM public.companies
ON CONFLICT (company_id) DO NOTHING;