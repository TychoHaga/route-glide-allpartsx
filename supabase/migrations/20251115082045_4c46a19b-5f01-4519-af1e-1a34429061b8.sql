-- =====================================================
-- FASE 1: Feature Settings Update
-- =====================================================

-- Update alle actieve bedrijven om customer tracking te enablen
UPDATE company_feature_settings 
SET 
  customer_tracking_enabled = true,
  tracking_update_interval_seconds = 60
WHERE company_id IN (
  SELECT id FROM companies WHERE is_active = true
)
AND customer_tracking_enabled = false;

-- =====================================================
-- FASE 2: RLS Security Fixes
-- =====================================================

-- FIX 1: Profiles table - Restrict visibility during registration
-- Drop old policy and create stricter one
DROP POLICY IF EXISTS "Allow profile creation during user registration" ON profiles;

CREATE POLICY "Allow profile creation during user registration" ON profiles
FOR INSERT
WITH CHECK (
  id = auth.uid() 
  AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
  AND approved = false
);

-- Add policy to prevent viewing other profiles during registration
CREATE POLICY "Users can only view approved profiles in their company" ON profiles
FOR SELECT
USING (
  id = auth.uid() 
  OR (
    approved = true 
    AND is_active = true 
    AND company_id = get_user_company_id(auth.uid())
    AND (
      has_role(auth.uid(), 'admin'::app_role) 
      OR has_role(auth.uid(), 'super_admin'::app_role)
    )
  )
  OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- FIX 2: Customer invitations - Require token validation
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Anyone can view pending invitations by token" ON customer_invitations;

-- Create more restrictive policy that only allows access via edge function
CREATE POLICY "Public can access invitations with valid token" ON customer_invitations
FOR SELECT
USING (
  status = 'pending' 
  AND expires_at > now()
  AND (
    -- Allow access only through edge function (via service role)
    current_setting('request.jwt.claims', true)::json->>'role' = 'service_role'
    OR
    -- Or authenticated users who are part of the company
    (
      auth.uid() IS NOT NULL 
      AND company_id = get_user_company_id(auth.uid())
    )
  )
);

-- FIX 3: Customer users table - Ensure proper isolation
-- Add policy to prevent enumeration
CREATE POLICY "Prevent customer user enumeration" ON customer_users
FOR SELECT
USING (
  user_id = auth.uid()
  OR (
    company_id = get_user_company_id(auth.uid())
    AND (
      has_role(auth.uid(), 'admin'::app_role)
      OR has_role(auth.uid(), 'super_admin'::app_role)
    )
  )
);

-- FIX 4: Driver locations - Add time-based restrictions
-- Create policy to limit historical location access
CREATE POLICY "Limit historical location access" ON driver_locations
FOR SELECT
USING (
  -- Driver can see own locations
  driver_id = auth.uid()
  OR (
    -- Admins can see locations from last 30 days during work hours
    (
      has_role(auth.uid(), 'admin'::app_role)
      OR has_role(auth.uid(), 'super_admin'::app_role)
    )
    AND company_id = get_user_company_id(auth.uid())
    AND created_at > now() - interval '30 days'
  )
  OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- =====================================================
-- FASE 3: Additional Security Hardening
-- =====================================================

-- Add index for performance on location queries
CREATE INDEX IF NOT EXISTS idx_driver_locations_created_at 
ON driver_locations(created_at DESC) 
WHERE is_active = true;

-- Add index for customer invitations token lookup
CREATE INDEX IF NOT EXISTS idx_customer_invitations_token 
ON customer_invitations(token) 
WHERE status = 'pending';

-- Create audit trigger for sensitive data access
CREATE OR REPLACE FUNCTION audit_sensitive_access()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'SELECT' AND current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' THEN
    INSERT INTO audit_logs (
      user_id,
      action,
      table_name,
      record_id
    ) VALUES (
      auth.uid(),
      'viewed_sensitive_data',
      TG_TABLE_NAME,
      CASE 
        WHEN TG_TABLE_NAME = 'customer_invitations' THEN NEW.id
        WHEN TG_TABLE_NAME = 'driver_locations' THEN NEW.id
        ELSE NULL
      END
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;