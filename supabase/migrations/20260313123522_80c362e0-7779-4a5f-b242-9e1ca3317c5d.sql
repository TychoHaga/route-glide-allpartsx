
-- Add new feature columns to company_feature_settings
ALTER TABLE public.company_feature_settings
  ADD COLUMN IF NOT EXISTS signature_required_on_delivery boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS failure_reasons_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS barcode_scanning_enabled boolean NOT NULL DEFAULT false;

-- Add new columns to tasks
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS signature_url text,
  ADD COLUMN IF NOT EXISTS failure_reason text,
  ADD COLUMN IF NOT EXISTS barcode_scanned text;
