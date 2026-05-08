-- Create time tracking configuration table for companies
CREATE TABLE public.company_time_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  time_tracking_enabled BOOLEAN NOT NULL DEFAULT false,
  paid_time_start TIME NOT NULL DEFAULT '08:00:00'::time,
  paid_time_end TIME NOT NULL DEFAULT '17:00:00'::time,
  lunch_break_duration_minutes INTEGER DEFAULT 30,
  overtime_multiplier NUMERIC(3,2) DEFAULT 1.5,
  weekend_multiplier NUMERIC(3,2) DEFAULT 2.0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

-- Create time entries table
CREATE TABLE public.time_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  route_id UUID REFERENCES public.routes(id) ON DELETE SET NULL,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE,
  break_duration_minutes INTEGER DEFAULT 0,
  is_overtime BOOLEAN DEFAULT false,
  is_weekend BOOLEAN DEFAULT false,
  hourly_rate NUMERIC(10,2),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'approved', 'paid')),
  approved_by UUID,
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_time_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;

-- RLS policies for company_time_settings
CREATE POLICY "Company members can view time settings" 
ON public.company_time_settings 
FOR SELECT 
USING (company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Admins can manage company time settings" 
ON public.company_time_settings 
FOR ALL 
USING (
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])) 
  AND (company_id = get_user_company_id(auth.uid()) OR get_user_role(auth.uid()) = 'super_admin'::user_role)
);

-- RLS policies for time_entries  
CREATE POLICY "Users can view their own time entries" 
ON public.time_entries 
FOR SELECT 
USING (user_id = auth.uid() OR (
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])) 
  AND (company_id = get_user_company_id(auth.uid()) OR get_user_role(auth.uid()) = 'super_admin'::user_role)
));

CREATE POLICY "Users can create their own time entries" 
ON public.time_entries 
FOR INSERT 
WITH CHECK (user_id = auth.uid() AND company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Users can update their own time entries" 
ON public.time_entries 
FOR UPDATE 
USING (user_id = auth.uid() AND status IN ('active', 'completed'))
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can approve time entries" 
ON public.time_entries 
FOR UPDATE 
USING (
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])) 
  AND (company_id = get_user_company_id(auth.uid()) OR get_user_role(auth.uid()) = 'super_admin'::user_role)
);

-- Add updated_at triggers
CREATE TRIGGER update_company_time_settings_updated_at
BEFORE UPDATE ON public.company_time_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_time_entries_updated_at
BEFORE UPDATE ON public.time_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance (without using non-immutable functions)
CREATE INDEX idx_time_entries_user_id ON public.time_entries(user_id);
CREATE INDEX idx_time_entries_company_id ON public.time_entries(company_id);
CREATE INDEX idx_time_entries_status ON public.time_entries(status);
CREATE INDEX idx_time_entries_start_time ON public.time_entries(start_time);