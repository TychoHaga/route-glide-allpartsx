-- Create table for driver route ordering with scheduled times
CREATE TABLE IF NOT EXISTS public.driver_route_order (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  scheduled_time TIME,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(driver_id, route_id)
);

-- Enable RLS
ALTER TABLE public.driver_route_order ENABLE ROW LEVEL SECURITY;

-- Admins can manage route ordering for their company
CREATE POLICY "Admins manage driver route order"
ON public.driver_route_order
FOR ALL
USING (
  (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  AND (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'super_admin'::app_role))
);

-- Drivers can view their own route ordering
CREATE POLICY "Drivers view own route order"
ON public.driver_route_order
FOR SELECT
USING (driver_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.driver_route_order TO authenticated;
GRANT ALL ON public.driver_route_order TO service_role;

-- Create index for faster lookups
CREATE INDEX idx_driver_route_order_driver ON public.driver_route_order(driver_id);
CREATE INDEX idx_driver_route_order_route ON public.driver_route_order(route_id);