-- Enable pg_cron extension for scheduled tasks
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create cron job to run auto time tracking every 5 minutes
SELECT cron.schedule(
  'auto-time-tracking-job',
  '*/5 * * * *', -- Every 5 minutes
  $$
  SELECT
    net.http_post(
        url:='https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/auto-time-tracking',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6eWdqaHl0a3Zmamd0a3JsZGlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDg4MzU1MTEsImV4cCI6MjA2NDQxMTUxMX0.oGW3Ok_XJJ2AM7YPXApT65xxaigJyppn5jFQzrah1Uk"}'::jsonb,
        body:=concat('{"timestamp": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);