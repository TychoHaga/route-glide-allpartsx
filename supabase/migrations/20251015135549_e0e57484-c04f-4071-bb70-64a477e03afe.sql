-- Verander de standaard waarde van lunch_break_duration_minutes naar 0
ALTER TABLE public.company_time_settings 
ALTER COLUMN lunch_break_duration_minutes SET DEFAULT 0;

-- Update bestaande records die nog op 30 minuten staan naar 0 minuten
UPDATE public.company_time_settings 
SET lunch_break_duration_minutes = 0 
WHERE lunch_break_duration_minutes = 30;