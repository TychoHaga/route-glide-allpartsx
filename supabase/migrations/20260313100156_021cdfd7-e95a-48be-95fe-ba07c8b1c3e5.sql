SELECT cron.schedule(
  'cleanup-tasks-after-18-v2',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/cleanup-completed-tasks',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6eWdqaHl0a3Zmamd0a3JsZGlpIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0ODgzNTUxMSwiZXhwIjoyMDY0NDExNTExfQ.LBjqChtSdRQKP0U_HdBjMCFaGWi0cSRjHRMmjW5LHWA'
    ),
    body := '{}'::jsonb
  ) as request_id;
  $$
);