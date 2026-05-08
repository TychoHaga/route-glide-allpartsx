-- First, unschedule the existing cron jobs that use the broken current_setting approach
SELECT cron.unschedule('auto-create-supplier-tasks-daily');
SELECT cron.unschedule('cleanup-completed-tasks-daily');

-- Store the CRON_SECRET in Supabase Vault
-- IMPORTANT: Replace 'REPLACE_WITH_YOUR_CRON_SECRET' with the actual secret value
-- that matches the CRON_SECRET environment variable in your edge functions
SELECT vault.create_secret(
  'REPLACE_WITH_YOUR_CRON_SECRET',
  'cron_secret',
  'Secret for edge function cron job authentication'
);

-- Re-schedule the auto-create-supplier-tasks cron job using Vault secret
SELECT cron.schedule(
  'auto-create-supplier-tasks-daily',
  '0 6 * * *',
  $$
  SELECT extensions.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/auto-create-supplier-tasks',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Re-schedule the cleanup-completed-tasks cron job using Vault secret
SELECT cron.schedule(
  'cleanup-completed-tasks-daily',
  '59 23 * * *',
  $$
  SELECT extensions.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/cleanup-completed-tasks',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret' LIMIT 1)
    ),
    body := '{}'::jsonb
  );
  $$
);