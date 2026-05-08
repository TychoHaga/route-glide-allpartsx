-- Create vehicles table
CREATE TABLE public.vehicles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  license_plate TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER,
  fuel_type TEXT DEFAULT 'diesel',
  max_capacity_kg INTEGER,
  company_id UUID NOT NULL REFERENCES public.companies(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create vehicle assignments table (many-to-many between drivers and vehicles)
CREATE TABLE public.vehicle_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  unassigned_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_assignments ENABLE ROW LEVEL SECURITY;

-- Create policies for vehicles
CREATE POLICY "Company members can manage vehicles" 
ON public.vehicles 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- Create policies for vehicle assignments
CREATE POLICY "Company members can manage vehicle assignments" 
ON public.vehicle_assignments 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM public.vehicles v 
  WHERE v.id = vehicle_assignments.vehicle_id 
  AND v.company_id = get_user_company_id(auth.uid())
));

-- Create indexes for performance
CREATE INDEX idx_vehicles_license_plate ON public.vehicles(license_plate);
CREATE INDEX idx_vehicles_company_id ON public.vehicles(company_id);
CREATE INDEX idx_vehicle_assignments_driver_id ON public.vehicle_assignments(driver_id);
CREATE INDEX idx_vehicle_assignments_vehicle_id ON public.vehicle_assignments(vehicle_id);
CREATE INDEX idx_vehicle_assignments_active ON public.vehicle_assignments(is_active);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_vehicles_updated_at
BEFORE UPDATE ON public.vehicles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add vehicle_id to driver_locations table for better tracking
ALTER TABLE public.driver_locations 
ADD COLUMN vehicle_id UUID REFERENCES public.vehicles(id);

-- Create index for vehicle tracking
CREATE INDEX idx_driver_locations_vehicle_id ON public.driver_locations(vehicle_id);