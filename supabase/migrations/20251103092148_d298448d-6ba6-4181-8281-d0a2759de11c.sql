-- Comprehensive Database Integrity Fix - Add CASCADE Constraints
-- This migration ensures orphaned records are automatically cleaned up

-- ============================================
-- FASE 1: ROUTE-GERELATEERDE CLEANUP
-- ============================================

-- Clean up orphaned driver_locations
DELETE FROM public.driver_locations
WHERE route_id IS NOT NULL 
AND route_id NOT IN (SELECT id FROM public.routes);

-- Fix driver_locations.route_id constraint
ALTER TABLE public.driver_locations
DROP CONSTRAINT IF EXISTS driver_locations_route_id_fkey;

ALTER TABLE public.driver_locations
ADD CONSTRAINT driver_locations_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- Clean up orphaned tasks
DELETE FROM public.tasks
WHERE route_id NOT IN (SELECT id FROM public.routes);

-- Fix tasks.route_id constraint
ALTER TABLE public.tasks
DROP CONSTRAINT IF EXISTS tasks_route_id_fkey;

ALTER TABLE public.tasks
ADD CONSTRAINT tasks_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- Clean up orphaned returns
DELETE FROM public.returns
WHERE route_id NOT IN (SELECT id FROM public.routes);

-- Fix returns.route_id constraint
ALTER TABLE public.returns
DROP CONSTRAINT IF EXISTS returns_route_id_fkey;

ALTER TABLE public.returns
ADD CONSTRAINT returns_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- Clean up orphaned time_entries
DELETE FROM public.time_entries
WHERE route_id IS NOT NULL 
AND route_id NOT IN (SELECT id FROM public.routes);

-- Fix time_entries.route_id constraint
ALTER TABLE public.time_entries
DROP CONSTRAINT IF EXISTS time_entries_route_id_fkey;

ALTER TABLE public.time_entries
ADD CONSTRAINT time_entries_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- Clean up orphaned route_analytics
DELETE FROM public.route_analytics
WHERE route_id NOT IN (SELECT id FROM public.routes);

-- Fix route_analytics.route_id constraint
ALTER TABLE public.route_analytics
DROP CONSTRAINT IF EXISTS route_analytics_route_id_fkey;

ALTER TABLE public.route_analytics
ADD CONSTRAINT route_analytics_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- ============================================
-- FASE 2: CUSTOMER-GERELATEERDE CLEANUP
-- ============================================

-- Clean up orphaned tasks (customer_id)
DELETE FROM public.tasks
WHERE customer_id NOT IN (SELECT id FROM public.customers);

-- Fix tasks.customer_id constraint
ALTER TABLE public.tasks
DROP CONSTRAINT IF EXISTS tasks_customer_id_fkey;

ALTER TABLE public.tasks
ADD CONSTRAINT tasks_customer_id_fkey 
FOREIGN KEY (customer_id) 
REFERENCES public.customers(id) 
ON DELETE CASCADE;

-- Clean up orphaned returns (customer_id)
DELETE FROM public.returns
WHERE customer_id NOT IN (SELECT id FROM public.customers);

-- Fix returns.customer_id constraint
ALTER TABLE public.returns
DROP CONSTRAINT IF EXISTS returns_customer_id_fkey;

ALTER TABLE public.returns
ADD CONSTRAINT returns_customer_id_fkey 
FOREIGN KEY (customer_id) 
REFERENCES public.customers(id) 
ON DELETE CASCADE;

-- ============================================
-- FASE 3: USER/PROFILE-GERELATEERDE CLEANUP
-- ============================================

-- Clean up orphaned daily_driver_assignments
DELETE FROM public.daily_driver_assignments
WHERE assigned_driver_id NOT IN (SELECT id FROM public.profiles);

-- Fix daily_driver_assignments.assigned_driver_id constraint
ALTER TABLE public.daily_driver_assignments
DROP CONSTRAINT IF EXISTS daily_driver_assignments_assigned_driver_id_fkey;

ALTER TABLE public.daily_driver_assignments
ADD CONSTRAINT daily_driver_assignments_assigned_driver_id_fkey 
FOREIGN KEY (assigned_driver_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;

-- Clean up orphaned time_entries (user_id)
DELETE FROM public.time_entries
WHERE user_id NOT IN (SELECT id FROM public.profiles);

-- Fix time_entries.user_id constraint
ALTER TABLE public.time_entries
DROP CONSTRAINT IF EXISTS time_entries_user_id_fkey;

ALTER TABLE public.time_entries
ADD CONSTRAINT time_entries_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;

-- Fix customer_visit_history.driver_id to SET NULL (historical data)
ALTER TABLE public.customer_visit_history
DROP CONSTRAINT IF EXISTS customer_visit_history_driver_id_fkey;

ALTER TABLE public.customer_visit_history
ADD CONSTRAINT customer_visit_history_driver_id_fkey 
FOREIGN KEY (driver_id) 
REFERENCES public.profiles(id) 
ON DELETE SET NULL;

-- Clean up orphaned notifications
DELETE FROM public.notifications
WHERE user_id NOT IN (SELECT id FROM public.profiles);

-- Fix notifications.user_id constraint
ALTER TABLE public.notifications
DROP CONSTRAINT IF EXISTS notifications_user_id_fkey;

ALTER TABLE public.notifications
ADD CONSTRAINT notifications_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;

-- Fix feedback.user_id to SET NULL (keep feedback but anonymize)
ALTER TABLE public.feedback
DROP CONSTRAINT IF EXISTS feedback_user_id_fkey;

ALTER TABLE public.feedback
ADD CONSTRAINT feedback_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(id) 
ON DELETE SET NULL;