-- Make sure cron + net extensions are available (idempotent)
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA public;

-- Reset today's stale 'delayed' tracking rows whose ETA is older than 30 min,
-- so the new live recalculator can re-classify them correctly.
UPDATE public.customer_delivery_tracking
SET status = 'in_progress',
    updated_at = now()
WHERE status = 'delayed'
  AND created_at >= (CURRENT_DATE AT TIME ZONE 'Europe/Amsterdam')
  AND (estimated_arrival IS NULL OR estimated_arrival < now() - interval '30 minutes');