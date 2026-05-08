
-- Table to track learned customer order per route based on driver behavior
CREATE TABLE public.learned_route_order (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  avg_position numeric NOT NULL DEFAULT 0,
  completion_count integer NOT NULL DEFAULT 0,
  last_completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (route_id, customer_id)
);

-- Enable RLS
ALTER TABLE public.learned_route_order ENABLE ROW LEVEL SECURITY;

-- Company members can view learned order for their routes
CREATE POLICY "Company members can view learned route order"
  ON public.learned_route_order
  FOR SELECT
  TO authenticated
  USING (company_id = get_user_company_id(auth.uid()));

-- Drivers and admins can manage learned route order
CREATE POLICY "Drivers and admins can manage learned route order"
  ON public.learned_route_order
  FOR ALL
  TO authenticated
  USING (
    (has_role(auth.uid(), 'driver'::app_role) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
    AND company_id = get_user_company_id(auth.uid())
  );

-- Index for fast lookups
CREATE INDEX idx_learned_route_order_route ON public.learned_route_order(route_id);

-- Trigger for updated_at
CREATE TRIGGER update_learned_route_order_updated_at
  BEFORE UPDATE ON public.learned_route_order
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
