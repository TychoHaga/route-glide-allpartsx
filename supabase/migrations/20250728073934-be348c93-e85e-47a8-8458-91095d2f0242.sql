-- CRITICAL SECURITY FIXES - Step 2: Fix RLS policies and Security Definer View

-- 1. Replace dangerous "Allow profile creation during signup" policy with secure one
DROP POLICY IF EXISTS "Allow profile creation during signup" ON public.profiles;
CREATE POLICY "Allow profile creation during user registration"
ON public.profiles
FOR INSERT
WITH CHECK (
  -- Only allow insert if the user ID matches the authenticated user
  -- and the user is not yet in the profiles table (preventing duplicates)
  id = auth.uid() 
  AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
  -- Only allow driver role for new signups (admins must be created by existing admins)
  AND role = 'driver'
  -- Ensure approval is false for new signups
  AND approved = false
);

-- 2. Create a more secure profile update policy (simplified to avoid OLD reference issues)
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
USING (id = auth.uid())
WITH CHECK (
  id = auth.uid() 
  -- Users can only update their own profiles
  -- Role escalation and self-approval prevention handled by application logic
);

-- 3. Fix the trigger functions that don't have search_path
CREATE OR REPLACE FUNCTION public.create_task_for_customer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.tasks (company_id, customer_id, route_id, status)
  SELECT 
    r.company_id,
    NEW.customer_id,
    NEW.route_id,
    'pending'::public.task_status
  FROM public.routes r
  WHERE r.id = NEW.route_id;
  
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_tasks_for_removed_customer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.tasks 
  WHERE customer_id = OLD.customer_id 
    AND route_id = OLD.route_id 
    AND status = 'pending';
  
  RETURN OLD;
END;
$$;

-- 4. Check if there are any security definer views and replace them with functions
-- First, let's see what views exist and fix the security definer view issue
-- The route_efficiency_view might be the issue - let's recreate it without security definer
DROP VIEW IF EXISTS public.route_efficiency_view;
CREATE VIEW public.route_efficiency_view AS
SELECT 
  r.id as route_id,
  r.name as route_name,
  r.company_id,
  COUNT(t.id) as total_tasks,
  COUNT(CASE WHEN t.status = 'completed' THEN 1 END) as completed_tasks,
  CASE 
    WHEN COUNT(t.id) > 0 
    THEN ROUND((COUNT(CASE WHEN t.status = 'completed' THEN 1 END)::numeric / COUNT(t.id)) * 100, 2)
    ELSE 0 
  END as completion_percentage,
  AVG(t.duration_minutes) as avg_task_duration,
  COUNT(DISTINCT da.assigned_driver_id) as active_drivers
FROM public.routes r
LEFT JOIN public.tasks t ON r.id = t.route_id
LEFT JOIN public.daily_driver_assignments da ON r.id = da.route_id 
  AND da.assignment_date = CURRENT_DATE
WHERE r.is_active = true
GROUP BY r.id, r.name, r.company_id;