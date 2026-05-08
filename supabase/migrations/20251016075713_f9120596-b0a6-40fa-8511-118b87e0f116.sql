-- Enhance customer_visit_history table
ALTER TABLE customer_visit_history 
ADD COLUMN IF NOT EXISTS notes TEXT,
ADD COLUMN IF NOT EXISTS photos TEXT[],
ADD COLUMN IF NOT EXISTS delivery_success BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS issues TEXT,
ADD COLUMN IF NOT EXISTS rating INTEGER CHECK (rating >= 1 AND rating <= 5);

-- Create note_templates table
CREATE TABLE IF NOT EXISTS note_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  template_text TEXT NOT NULL,
  category TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on note_templates
ALTER TABLE note_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies for note_templates
CREATE POLICY "Company members can view their note templates"
ON note_templates FOR SELECT
USING (company_id = get_user_company_id(auth.uid()));

CREATE POLICY "Admins can manage note templates"
ON note_templates FOR ALL
USING (
  (get_user_role(auth.uid()) = ANY (ARRAY['admin'::user_role, 'super_admin'::user_role])) 
  AND (company_id = get_user_company_id(auth.uid()) OR get_user_role(auth.uid()) = 'super_admin'::user_role)
);

-- Add trigger for updated_at
CREATE TRIGGER update_note_templates_updated_at
BEFORE UPDATE ON note_templates
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();