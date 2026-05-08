-- CRITICAL SECURITY FIXES (Fixed version)

-- 1. Add proper audit logging for user operations
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  action text NOT NULL,
  table_name text,
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can view all audit logs" 
ON public.audit_logs 
FOR SELECT 
USING (get_user_role(auth.uid()) = 'super_admin');

-- 2. Add rate limiting table for sensitive operations
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL, -- IP or user_id
  action text NOT NULL,
  count integer DEFAULT 1,
  window_start timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(identifier, action, window_start)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own rate limits" 
ON public.rate_limits 
FOR SELECT 
USING (identifier = auth.uid()::text OR get_user_role(auth.uid()) = 'super_admin');

-- 3. Add password reset tokens table for secure password reset
CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only access their own reset tokens" 
ON public.password_reset_tokens 
FOR ALL 
USING (user_id = auth.uid());

-- 4. Fix profiles with NULL company_id (for super_admins, this is allowed)
-- For security, we'll require company_id for non-super_admin users
-- First, create a default company for orphaned users if needed
DO $$
DECLARE
    default_company_id uuid;
BEGIN
    -- Check if there's a default company, if not create one
    SELECT id INTO default_company_id FROM public.companies WHERE name = 'Default Company' LIMIT 1;
    
    IF default_company_id IS NULL THEN
        INSERT INTO public.companies (name, address, phone_number, contact_email) 
        VALUES ('Default Company', 'Unknown Address', 'Unknown', 'admin@defaultcompany.com')
        RETURNING id INTO default_company_id;
    END IF;
    
    -- Update profiles with NULL company_id (except super_admins)
    UPDATE public.profiles 
    SET company_id = default_company_id 
    WHERE company_id IS NULL AND role != 'super_admin';
END $$;

-- 5. Create function to log audit events
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action text,
  p_table_name text DEFAULT NULL,
  p_record_id uuid DEFAULT NULL,
  p_old_values jsonb DEFAULT NULL,
  p_new_values jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    user_id, action, table_name, record_id, old_values, new_values
  ) VALUES (
    auth.uid(), p_action, p_table_name, p_record_id, p_old_values, p_new_values
  );
END;
$$;

-- 6. Create rate limiting function
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_identifier text,
  p_action text,
  p_max_requests integer DEFAULT 5,
  p_window_minutes integer DEFAULT 15
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  request_count integer;
  window_start timestamp with time zone;
BEGIN
  window_start := date_trunc('minute', now()) - (p_window_minutes || ' minutes')::interval;
  
  -- Clean old records
  DELETE FROM public.rate_limits 
  WHERE window_start < (now() - (p_window_minutes || ' minutes')::interval);
  
  -- Get current count
  SELECT COALESCE(SUM(count), 0) INTO request_count
  FROM public.rate_limits
  WHERE identifier = p_identifier 
    AND action = p_action 
    AND window_start >= window_start;
  
  -- Check if limit exceeded
  IF request_count >= p_max_requests THEN
    RETURN false;
  END IF;
  
  -- Record this request
  INSERT INTO public.rate_limits (identifier, action, count, window_start)
  VALUES (p_identifier, p_action, 1, date_trunc('minute', now()))
  ON CONFLICT (identifier, action, window_start)
  DO UPDATE SET count = rate_limits.count + 1;
  
  RETURN true;
END;
$$;