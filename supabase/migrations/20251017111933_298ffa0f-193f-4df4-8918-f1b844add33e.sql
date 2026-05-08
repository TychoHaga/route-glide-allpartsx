-- Voeg last_seen_at kolom toe aan profiles tabel
ALTER TABLE public.profiles 
ADD COLUMN last_seen_at timestamp with time zone;

-- Index toevoegen voor betere performance bij queries
CREATE INDEX idx_profiles_last_seen_at ON public.profiles(last_seen_at DESC);

-- Comment toevoegen voor documentatie
COMMENT ON COLUMN public.profiles.last_seen_at IS 'Timestamp van laatste activiteit van de gebruiker';