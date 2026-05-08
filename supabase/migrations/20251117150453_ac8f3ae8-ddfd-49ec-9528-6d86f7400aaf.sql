-- Create geocoding cache table
CREATE TABLE IF NOT EXISTS public.geocoding_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  latitude numeric(10, 7) NOT NULL,
  longitude numeric(10, 7) NOT NULL,
  address text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT unique_coordinates UNIQUE(latitude, longitude)
);

-- Create index for fast coordinate lookups
CREATE INDEX IF NOT EXISTS idx_geocoding_coords ON public.geocoding_cache(latitude, longitude);

-- Enable RLS
ALTER TABLE public.geocoding_cache ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read cache
CREATE POLICY "Authenticated users can read geocoding cache"
  ON public.geocoding_cache
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert into cache
CREATE POLICY "Authenticated users can insert geocoding cache"
  ON public.geocoding_cache
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Trigger to update updated_at timestamp
CREATE TRIGGER update_geocoding_cache_updated_at
  BEFORE UPDATE ON public.geocoding_cache
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();