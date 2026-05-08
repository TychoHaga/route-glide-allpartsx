
-- Block direct client writes to rate_limits table
-- The check_rate_limit SECURITY DEFINER function handles all writes

CREATE POLICY "Block direct inserts to rate_limits"
ON public.rate_limits
FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "Block direct updates to rate_limits"
ON public.rate_limits
FOR UPDATE
TO authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "Block direct deletes from rate_limits"
ON public.rate_limits
FOR DELETE
TO authenticated
USING (false);
