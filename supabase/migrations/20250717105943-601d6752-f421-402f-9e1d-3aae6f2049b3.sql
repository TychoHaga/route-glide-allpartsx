-- Create driver_locations table for real-time location tracking
CREATE TABLE public.driver_locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  driver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  latitude NUMERIC NOT NULL,
  longitude NUMERIC NOT NULL,
  accuracy NUMERIC,
  heading NUMERIC,
  speed NUMERIC,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  battery_level INTEGER,
  route_id UUID REFERENCES public.routes(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.driver_locations ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Drivers can insert their own location data
CREATE POLICY "Drivers can insert their own location" 
ON public.driver_locations 
FOR INSERT 
WITH CHECK (auth.uid() = driver_id);

-- RLS Policy: Drivers can update their own location data
CREATE POLICY "Drivers can update their own location" 
ON public.driver_locations 
FOR UPDATE 
USING (auth.uid() = driver_id);

-- RLS Policy: Admins can view all locations from their company
CREATE POLICY "Admins can view company driver locations" 
ON public.driver_locations 
FOR SELECT 
USING (
  get_user_role(auth.uid()) = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role]) 
  AND (
    company_id = get_user_company_id(auth.uid()) 
    OR get_user_role(auth.uid()) = 'super_admin'::user_role
  )
);

-- RLS Policy: Super admins can manage all locations
CREATE POLICY "Super admins can manage all driver locations" 
ON public.driver_locations 
FOR ALL 
USING (get_user_role(auth.uid()) = 'super_admin'::user_role);

-- Create index for better performance on queries
CREATE INDEX idx_driver_locations_driver_timestamp ON public.driver_locations(driver_id, timestamp DESC);
CREATE INDEX idx_driver_locations_company_active ON public.driver_locations(company_id, is_active);
CREATE INDEX idx_driver_locations_route ON public.driver_locations(route_id) WHERE route_id IS NOT NULL;

-- Enable realtime for driver_locations table
ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_locations;