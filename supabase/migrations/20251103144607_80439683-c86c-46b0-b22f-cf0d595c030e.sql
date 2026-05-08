-- Add opening_hours column to customers table
ALTER TABLE public.customers 
ADD COLUMN opening_hours JSONB DEFAULT '{
  "monday": true,
  "tuesday": true,
  "wednesday": true,
  "thursday": true,
  "friday": true,
  "saturday": false,
  "sunday": false
}'::jsonb;

-- Add optional closed_dates column for specific closing days (holidays, etc)
ALTER TABLE public.customers
ADD COLUMN closed_dates DATE[] DEFAULT '{}';

-- Add comment for documentation
COMMENT ON COLUMN public.customers.opening_hours IS 'JSON object with boolean values for each day of the week indicating if the customer is open';
COMMENT ON COLUMN public.customers.closed_dates IS 'Array of specific dates when the customer is closed (holidays, vacation days, etc)';