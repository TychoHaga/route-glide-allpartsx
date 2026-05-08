-- Add customer_map_enabled setting to company_feature_settings
ALTER TABLE company_feature_settings 
ADD COLUMN customer_map_enabled boolean NOT NULL DEFAULT true;