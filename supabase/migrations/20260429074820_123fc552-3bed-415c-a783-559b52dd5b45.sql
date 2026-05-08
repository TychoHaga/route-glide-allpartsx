SELECT cron.schedule(
  'recalc-customer-eta',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://hzygjhytkvfjgtkrldii.supabase.co/functions/v1/recalculate-customer-eta',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6eWdqaHl0a3Zmamd0a3JsZGlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUyMTIwMDcsImV4cCI6MjA5MDU3MjAwN30.ZIgCx2GT0AHhGoGaO-KULFNn757iH_UtFptxsHSjlG0'
    ),
    body := jsonb_build_object('triggered_at', now())
  );
  $$
);