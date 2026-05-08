-- Enable required extensions for cron jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Create a cron job to run the auto-create-supplier-tasks function daily at 6:00 AM
SELECT cron.schedule(
  'auto-create-supplier-tasks-daily',
  '0 6 * * *', -- Every day at 6:00 AM
  $$
  SELECT
    net.http_post(
        url:='https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/auto-create-supplier-tasks',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6eWdqaHl0a3Zmamd0a3JsZGlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDg4MzU1MTEsImV4cCI6MjA2NDQxMTUxMX0.oGW3Ok_XJJ2AM7YPXApT65xxaigJyppn5jFQzrah1Uk"}'::jsonb,
        body:='{"trigger": "cron", "time": "' || now() || '"}'::jsonb
    ) as request_id;
  $$
);

-- Check if the cron job was created successfully
SELECT * FROM cron.job WHERE jobname = 'auto-create-supplier-tasks-daily';