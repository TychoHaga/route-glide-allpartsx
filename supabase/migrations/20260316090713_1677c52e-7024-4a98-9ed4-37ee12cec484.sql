ALTER TABLE public.company_feature_settings
  ADD COLUMN fuel_price_per_liter numeric NOT NULL DEFAULT 1.65,
  ADD COLUMN time_cost_per_minute numeric NOT NULL DEFAULT 0.50,
  ADD COLUMN fuel_saving_percentage numeric NOT NULL DEFAULT 5;