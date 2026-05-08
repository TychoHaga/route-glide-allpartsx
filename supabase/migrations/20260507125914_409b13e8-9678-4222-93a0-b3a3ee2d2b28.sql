ALTER TABLE public.company_feature_settings
ADD COLUMN IF NOT EXISTS failure_reasons jsonb NOT NULL DEFAULT '[
  {"label":"Niet thuis"},
  {"label":"Adres niet gevonden"},
  {"label":"Geweigerd"},
  {"label":"Gesloten"}
]'::jsonb;