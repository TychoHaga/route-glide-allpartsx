-- Step 2: Create tables and policies (now customer role is available)

-- Create customer_users table for customer accounts
CREATE TABLE public.customer_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  phone_number TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  invited_by UUID REFERENCES auth.users(id),
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  last_seen_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(customer_id),
  UNIQUE(email)
);

-- Create customer_invitations table
CREATE TABLE public.customer_invitations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  invited_by UUID NOT NULL REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(customer_id, email)
);

-- Create customer_delivery_tracking table (read-only history for customers)
CREATE TABLE public.customer_delivery_tracking (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES public.routes(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES auth.users(id),
  task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('scheduled', 'in_progress', 'completed', 'delayed')),
  estimated_arrival TIMESTAMP WITH TIME ZONE,
  actual_arrival TIMESTAMP WITH TIME ZONE,
  stops_remaining INTEGER,
  current_driver_location JSONB,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add customer tracking settings to company_feature_settings
ALTER TABLE public.company_feature_settings
ADD COLUMN IF NOT EXISTS customer_tracking_enabled BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS tracking_update_interval_seconds INTEGER NOT NULL DEFAULT 60;

-- Enable RLS
ALTER TABLE public.customer_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_delivery_tracking ENABLE ROW LEVEL SECURITY;

-- RLS Policies for customer_users
CREATE POLICY "Admins can manage customer users"
ON public.customer_users
FOR ALL
USING (
  (has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'super_admin'::public.app_role))
);

CREATE POLICY "Customer users can view their own record"
ON public.customer_users
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Customer users can update their own record"
ON public.customer_users
FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- RLS Policies for customer_invitations
CREATE POLICY "Admins can manage customer invitations"
ON public.customer_invitations
FOR ALL
USING (
  (has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'super_admin'::public.app_role))
);

CREATE POLICY "Anyone can view pending invitations by token"
ON public.customer_invitations
FOR SELECT
USING (status = 'pending' AND expires_at > now());

-- RLS Policies for customer_delivery_tracking
CREATE POLICY "Customers can view their own deliveries (last 7 days)"
ON public.customer_delivery_tracking
FOR SELECT
USING (
  has_role(auth.uid(), 'customer'::public.app_role)
  AND customer_id IN (
    SELECT customer_id FROM public.customer_users WHERE user_id = auth.uid()
  )
  AND created_at >= (now() - interval '7 days')
);

CREATE POLICY "Admins and drivers can manage delivery tracking"
ON public.customer_delivery_tracking
FOR ALL
USING (
  (has_role(auth.uid(), 'admin'::public.app_role) OR has_role(auth.uid(), 'super_admin'::public.app_role) OR has_role(auth.uid(), 'driver'::public.app_role))
  AND (company_id = get_user_company_id(auth.uid()) OR has_role(auth.uid(), 'super_admin'::public.app_role))
);

-- Create indexes for performance
CREATE INDEX idx_customer_users_customer_id ON public.customer_users(customer_id);
CREATE INDEX idx_customer_users_company_id ON public.customer_users(company_id);
CREATE INDEX idx_customer_users_email ON public.customer_users(email);
CREATE INDEX idx_customer_users_user_id ON public.customer_users(user_id);
CREATE INDEX idx_customer_invitations_token ON public.customer_invitations(token);
CREATE INDEX idx_customer_invitations_status ON public.customer_invitations(status);
CREATE INDEX idx_customer_delivery_tracking_customer_id ON public.customer_delivery_tracking(customer_id);
CREATE INDEX idx_customer_delivery_tracking_created_at ON public.customer_delivery_tracking(created_at);

-- Function to clean up expired invitations
CREATE OR REPLACE FUNCTION public.cleanup_expired_customer_invitations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.customer_invitations
  SET status = 'expired'
  WHERE status = 'pending' 
  AND expires_at < now();
END;
$$;

-- Function to clean up old delivery tracking records (older than 7 days)
CREATE OR REPLACE FUNCTION public.cleanup_old_delivery_tracking()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.customer_delivery_tracking
  WHERE created_at < (now() - interval '7 days');
END;
$$;

-- Trigger to update updated_at timestamp
CREATE TRIGGER update_customer_users_updated_at
BEFORE UPDATE ON public.customer_users
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_invitations_updated_at
BEFORE UPDATE ON public.customer_invitations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_delivery_tracking_updated_at
BEFORE UPDATE ON public.customer_delivery_tracking
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();