-- Functie om customer_id op te halen voor een user_id
CREATE OR REPLACE FUNCTION public.get_user_customer_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT customer_id
  FROM public.customer_users
  WHERE user_id = _user_id
  LIMIT 1;
$$;

-- Update de RLS policy voor customer_delivery_tracking om de nieuwe functie te gebruiken
DROP POLICY IF EXISTS "Customers can view their own deliveries (last 7 days)" ON customer_delivery_tracking;

CREATE POLICY "Customers can view their own deliveries (last 7 days)"
ON customer_delivery_tracking
FOR SELECT
USING (
  has_role(auth.uid(), 'customer'::app_role) 
  AND customer_id = get_user_customer_id(auth.uid())
  AND created_at >= (now() - interval '7 days')
);