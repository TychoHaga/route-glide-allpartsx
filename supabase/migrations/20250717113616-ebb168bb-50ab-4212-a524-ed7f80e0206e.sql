-- Create route analytics table for KPI tracking
CREATE TABLE public.route_analytics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id),
  route_id UUID NOT NULL REFERENCES routes(id),
  date DATE NOT NULL,
  total_tasks INTEGER NOT NULL DEFAULT 0,
  completed_tasks INTEGER NOT NULL DEFAULT 0,
  total_distance_km DECIMAL(10,2),
  total_duration_minutes INTEGER,
  fuel_efficiency_score INTEGER CHECK (fuel_efficiency_score >= 0 AND fuel_efficiency_score <= 100),
  on_time_percentage DECIMAL(5,2),
  customer_satisfaction_score INTEGER CHECK (customer_satisfaction_score >= 1 AND customer_satisfaction_score <= 5),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create route performance history table
CREATE TABLE public.route_performance_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id),
  route_id UUID NOT NULL REFERENCES routes(id),
  driver_id UUID NOT NULL REFERENCES profiles(id),
  date DATE NOT NULL,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  planned_duration_minutes INTEGER,
  actual_duration_minutes INTEGER,
  planned_distance_km DECIMAL(10,2),
  actual_distance_km DECIMAL(10,2),
  tasks_completed INTEGER NOT NULL DEFAULT 0,
  tasks_total INTEGER NOT NULL DEFAULT 0,
  delays_count INTEGER NOT NULL DEFAULT 0,
  fuel_consumed_liters DECIMAL(8,2),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create push subscriptions table for web notifications
CREATE TABLE public.push_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id),
  endpoint TEXT NOT NULL,
  p256dh_key TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, endpoint)
);

-- Create notifications table for notification history
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id),
  user_id UUID NOT NULL REFERENCES profiles(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  action_url TEXT,
  related_entity_type TEXT,
  related_entity_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  read_at TIMESTAMP WITH TIME ZONE
);

-- Create notification preferences table
CREATE TABLE public.notification_preferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id),
  task_completion BOOLEAN NOT NULL DEFAULT true,
  route_changes BOOLEAN NOT NULL DEFAULT true,
  system_alerts BOOLEAN NOT NULL DEFAULT true,
  performance_reports BOOLEAN NOT NULL DEFAULT false,
  daily_summary BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Create route optimization sessions table
CREATE TABLE public.route_optimization_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id),
  route_id UUID NOT NULL REFERENCES routes(id),
  optimized_by UUID NOT NULL REFERENCES profiles(id),
  optimization_type TEXT NOT NULL DEFAULT 'manual',
  original_order JSONB,
  optimized_order JSONB,
  distance_saved_km DECIMAL(10,2),
  time_saved_minutes INTEGER,
  fuel_saved_liters DECIMAL(8,2),
  cost_saved_euros DECIMAL(10,2),
  optimization_score INTEGER CHECK (optimization_score >= 0 AND optimization_score <= 100),
  applied_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create traffic patterns table
CREATE TABLE public.traffic_patterns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id),
  route_segment_hash TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  hour_of_day INTEGER NOT NULL CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
  average_speed_kmh DECIMAL(5,2),
  congestion_level TEXT NOT NULL DEFAULT 'normal' CHECK (congestion_level IN ('light', 'normal', 'heavy', 'severe')),
  travel_time_minutes INTEGER,
  sample_count INTEGER NOT NULL DEFAULT 1,
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(company_id, route_segment_hash, day_of_week, hour_of_day)
);

-- Enable RLS on all new tables
ALTER TABLE public.route_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_performance_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_optimization_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffic_patterns ENABLE ROW LEVEL SECURITY;

-- RLS Policies for route_analytics
CREATE POLICY "Company members can manage route analytics" 
ON public.route_analytics 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- RLS Policies for route_performance_history
CREATE POLICY "Company members can manage route performance history" 
ON public.route_performance_history 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- RLS Policies for push_subscriptions
CREATE POLICY "Users can manage their own push subscriptions" 
ON public.push_subscriptions 
FOR ALL 
USING (user_id = auth.uid());

CREATE POLICY "Admins can view company push subscriptions" 
ON public.push_subscriptions 
FOR SELECT 
USING (
  get_user_role(auth.uid()) = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role]) 
  AND EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = push_subscriptions.user_id 
    AND company_id = get_user_company_id(auth.uid())
  )
);

-- RLS Policies for notifications
CREATE POLICY "Users can view their own notifications" 
ON public.notifications 
FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications" 
ON public.notifications 
FOR UPDATE 
USING (user_id = auth.uid());

CREATE POLICY "Company admins can create notifications for company users" 
ON public.notifications 
FOR INSERT 
WITH CHECK (
  get_user_role(auth.uid()) = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role]) 
  AND company_id = get_user_company_id(auth.uid())
);

-- RLS Policies for notification_preferences
CREATE POLICY "Users can manage their own notification preferences" 
ON public.notification_preferences 
FOR ALL 
USING (user_id = auth.uid());

-- RLS Policies for route_optimization_sessions
CREATE POLICY "Company members can manage route optimization sessions" 
ON public.route_optimization_sessions 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- RLS Policies for traffic_patterns
CREATE POLICY "Company members can manage traffic patterns" 
ON public.traffic_patterns 
FOR ALL 
USING (company_id = get_user_company_id(auth.uid()));

-- Create triggers for updated_at columns
CREATE TRIGGER update_route_analytics_updated_at
BEFORE UPDATE ON public.route_analytics
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_push_subscriptions_updated_at
BEFORE UPDATE ON public.push_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_notification_preferences_updated_at
BEFORE UPDATE ON public.notification_preferences
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create view for route efficiency metrics
CREATE VIEW public.route_efficiency_view AS
SELECT 
  r.id as route_id,
  r.name as route_name,
  r.company_id,
  COUNT(DISTINCT t.id) as total_tasks,
  COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END) as completed_tasks,
  ROUND(
    (COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END)::DECIMAL / 
     NULLIF(COUNT(DISTINCT t.id), 0)) * 100, 2
  ) as completion_percentage,
  AVG(t.duration_minutes) as avg_task_duration,
  COUNT(DISTINCT da.assigned_driver_id) as active_drivers
FROM routes r
LEFT JOIN tasks t ON r.id = t.route_id
LEFT JOIN daily_driver_assignments da ON r.id = da.route_id 
  AND da.assignment_date >= CURRENT_DATE - INTERVAL '7 days'
WHERE r.is_active = true
GROUP BY r.id, r.name, r.company_id;