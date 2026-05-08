-- Create ML predictions storage table
CREATE TABLE public.ml_predictions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  prediction_type TEXT NOT NULL, -- 'delivery_time', 'demand', 'efficiency', 'delay_risk'
  target_date DATE NOT NULL,
  target_entity_id UUID, -- route_id, customer_id, etc
  predicted_value JSONB NOT NULL,
  confidence_score NUMERIC CHECK (confidence_score >= 0 AND confidence_score <= 1),
  actual_value JSONB,
  model_version TEXT DEFAULT 'v1.0',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create weather data table for predictions
CREATE TABLE public.weather_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  location_hash TEXT NOT NULL, -- hash of lat/lng for privacy
  temperature NUMERIC,
  precipitation NUMERIC,
  wind_speed NUMERIC,
  visibility NUMERIC,
  weather_condition TEXT,
  impact_score NUMERIC, -- calculated impact on routes (0-1)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create smart route optimization sessions table
CREATE TABLE public.smart_route_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  route_id UUID NOT NULL REFERENCES public.routes(id),
  optimization_algorithm TEXT NOT NULL, -- 'genetic', 'neural', 'greedy', 'hybrid'
  input_constraints JSONB NOT NULL,
  predicted_savings JSONB,
  actual_savings JSONB,
  success_rate NUMERIC,
  learning_data JSONB, -- for ML improvement
  applied_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create predictive alerts table
CREATE TABLE public.predictive_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  alert_type TEXT NOT NULL, -- 'delay_risk', 'weather_impact', 'capacity_warning'
  severity TEXT NOT NULL DEFAULT 'medium', -- 'low', 'medium', 'high', 'critical'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  target_date DATE,
  related_entity_id UUID, -- route_id, customer_id, etc
  related_entity_type TEXT,
  action_required BOOLEAN DEFAULT false,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Create seasonal patterns table
CREATE TABLE public.seasonal_patterns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  pattern_type TEXT NOT NULL, -- 'demand', 'delivery_time', 'efficiency'
  month_of_year INTEGER CHECK (month_of_year >= 1 AND month_of_year <= 12),
  day_of_week INTEGER CHECK (day_of_week >= 0 AND day_of_week <= 6),
  hour_of_day INTEGER CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
  pattern_data JSONB NOT NULL,
  confidence_level NUMERIC CHECK (confidence_level >= 0 AND confidence_level <= 1),
  sample_size INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add indexes for performance
CREATE INDEX idx_ml_predictions_company_type_date ON public.ml_predictions(company_id, prediction_type, target_date);
CREATE INDEX idx_weather_data_location_date ON public.weather_data(location_hash, date);
CREATE INDEX idx_smart_route_sessions_company_route ON public.smart_route_sessions(company_id, route_id);
CREATE INDEX idx_predictive_alerts_user_unread ON public.predictive_alerts(user_id, is_read) WHERE is_read = false;
CREATE INDEX idx_seasonal_patterns_company_type ON public.seasonal_patterns(company_id, pattern_type);

-- Enable RLS on all new tables
ALTER TABLE public.ml_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weather_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_route_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictive_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasonal_patterns ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Company members can manage ML predictions" ON public.ml_predictions
FOR ALL USING (company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Company members can view weather data" ON public.weather_data
FOR SELECT USING (true); -- Weather data is generally public

CREATE POLICY "Company members can manage smart route sessions" ON public.smart_route_sessions
FOR ALL USING (company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Users can manage their predictive alerts" ON public.predictive_alerts
FOR ALL USING (user_id = auth.uid() OR (company_id = get_user_company_id(auth.uid()) AND get_user_role(auth.uid()) = ANY(ARRAY['admin'::user_role, 'super_admin'::user_role])));

CREATE POLICY "Company members can manage seasonal patterns" ON public.seasonal_patterns
FOR ALL USING (company_id = get_user_company_id(auth.uid()));

-- Add triggers for updated_at
CREATE TRIGGER update_ml_predictions_updated_at
BEFORE UPDATE ON public.ml_predictions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_smart_route_sessions_updated_at
BEFORE UPDATE ON public.smart_route_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_seasonal_patterns_updated_at
BEFORE UPDATE ON public.seasonal_patterns
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();