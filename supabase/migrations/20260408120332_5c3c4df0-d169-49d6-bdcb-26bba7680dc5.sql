-- Add unique constraint on address for geocoding_cache upsert operations
CREATE UNIQUE INDEX IF NOT EXISTS geocoding_cache_address_key ON public.geocoding_cache (address);