-- Create supplier recurring schedules table
CREATE TABLE public.supplier_recurring_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  supplier_id UUID NOT NULL,
  route_id UUID NOT NULL,
  days_of_week INTEGER[] NOT NULL, -- Array of day numbers (0=Sunday, 1=Monday, etc.)
  is_active BOOLEAN NOT NULL DEFAULT true,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NULL, -- Optional end date
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  company_id UUID NOT NULL
);

-- Add foreign key constraints
ALTER TABLE public.supplier_recurring_schedules 
ADD CONSTRAINT supplier_recurring_schedules_supplier_id_fkey 
FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE CASCADE;

ALTER TABLE public.supplier_recurring_schedules 
ADD CONSTRAINT supplier_recurring_schedules_route_id_fkey 
FOREIGN KEY (route_id) REFERENCES public.routes(id) ON DELETE CASCADE;

ALTER TABLE public.supplier_recurring_schedules 
ADD CONSTRAINT supplier_recurring_schedules_company_id_fkey 
FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE;

-- Enable RLS
ALTER TABLE public.supplier_recurring_schedules ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Company members can manage supplier schedules" 
ON public.supplier_recurring_schedules 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- Add updated_at trigger
CREATE TRIGGER update_supplier_recurring_schedules_updated_at
BEFORE UPDATE ON public.supplier_recurring_schedules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_supplier_recurring_schedules_supplier_id 
ON public.supplier_recurring_schedules(supplier_id);

CREATE INDEX idx_supplier_recurring_schedules_route_id 
ON public.supplier_recurring_schedules(route_id);

CREATE INDEX idx_supplier_recurring_schedules_active_schedules 
ON public.supplier_recurring_schedules(is_active, start_date, end_date) 
WHERE is_active = true;