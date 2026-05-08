-- Enable the pg_cron and pg_net extensions if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Schedule the auto-create-supplier-tasks cron job to run daily at 06:00 UTC
SELECT cron.schedule(
  'auto-create-supplier-tasks-daily',
  '0 6 * * *',
  $$
  SELECT extensions.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/auto-create-supplier-tasks',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', current_setting('app.settings.cron_secret', true)
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Schedule the cleanup-completed-tasks cron job to run daily at 23:59 UTC
SELECT cron.schedule(
  'cleanup-completed-tasks-daily',
  '59 23 * * *',
  $$
  SELECT extensions.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/cleanup-completed-tasks',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', current_setting('app.settings.cron_secret', true)
    ),
    body := '{}'::jsonb
  );
  $$
);