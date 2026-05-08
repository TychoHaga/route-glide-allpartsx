
-- Voeg foto_url en notes kolommen toe aan tasks tabel (als deze er nog niet zijn)
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Voeg company phone nummer toe
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS phone_number TEXT;

-- Maak een tabel voor klant bezoek geschiedenis (voor betere tijd indicaties)
CREATE TABLE IF NOT EXISTS customer_visit_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES customers(id),
  route_id UUID NOT NULL REFERENCES routes(id),
  visit_date DATE NOT NULL,
  estimated_time_minutes INTEGER,
  actual_time_minutes INTEGER,
  driver_id UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Index voor snellere queries
CREATE INDEX IF NOT EXISTS idx_customer_visit_history_customer_route 
ON customer_visit_history(customer_id, route_id);

-- Maak een tabel voor dagelijkse chauffeur selectie
CREATE TABLE IF NOT EXISTS daily_driver_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  route_id UUID NOT NULL REFERENCES routes(id),
  assigned_driver_id UUID NOT NULL REFERENCES profiles(id),
  assignment_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(route_id, assignment_date)
);

-- Voeg een status kolom toe aan returns voor betere tracking
ALTER TABLE returns
ADD COLUMN IF NOT EXISTS is_reported_by_driver BOOLEAN DEFAULT false;

-- RLS policies voor nieuwe tabellen
ALTER TABLE customer_visit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_driver_assignments ENABLE ROW LEVEL SECURITY;

-- Policies voor customer_visit_history
CREATE POLICY "Users can view visit history from their company" 
  ON customer_visit_history 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM customers c 
      WHERE c.id = customer_visit_history.customer_id 
      AND c.company_id = get_user_company_id(auth.uid())
    )
  );

CREATE POLICY "Users can insert visit history for their company" 
  ON customer_visit_history 
  FOR INSERT 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers c 
      WHERE c.id = customer_visit_history.customer_id 
      AND c.company_id = get_user_company_id(auth.uid())
    )
  );

-- Policies voor daily_driver_assignments
CREATE POLICY "Users can view assignments from their company" 
  ON daily_driver_assignments 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM routes r 
      WHERE r.id = daily_driver_assignments.route_id 
      AND r.company_id = get_user_company_id(auth.uid())
    )
  );

CREATE POLICY "Admins can manage assignments for their company" 
  ON daily_driver_assignments 
  FOR ALL 
  USING (
    get_user_role(auth.uid()) IN ('admin', 'super_admin') AND
    EXISTS (
      SELECT 1 FROM routes r 
      WHERE r.id = daily_driver_assignments.route_id 
      AND r.company_id = get_user_company_id(auth.uid())
    )
  );
