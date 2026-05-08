-- Add RLS policy for customers to view routes associated with their deliveries
CREATE POLICY "Customers can view routes for their deliveries"
ON public.routes
FOR SELECT
USING (
  has_role(auth.uid(), 'customer'::app_role)
  AND id IN (
    SELECT route_id 
    FROM public.customer_delivery_tracking 
    WHERE customer_id = get_user_customer_id(auth.uid())
  )
);