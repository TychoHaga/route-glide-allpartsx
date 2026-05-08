-- Ensure unique constraint for rate limit upserts
-- 1) Remove duplicates to allow adding the unique constraint
WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY identifier, action, window_start
           ORDER BY id
         ) AS rn
  FROM public.rate_limits
)
DELETE FROM public.rate_limits rl
USING duplicates d
WHERE rl.id = d.id AND d.rn > 1;

-- 2) Add the unique constraint used by ON CONFLICT in check_rate_limit()
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'rate_limits_unique_minute'
  ) THEN
    ALTER TABLE public.rate_limits
    ADD CONSTRAINT rate_limits_unique_minute
    UNIQUE (identifier, action, window_start);
  END IF;
END $$;