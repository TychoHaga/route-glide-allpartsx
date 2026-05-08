
-- Create new cron job that calls the SQL function directly (no edge function needed)
SELECT cron.schedule(
  'cleanup-completed-tasks-sql',
  '*/15 * * * *',
  $$SELECT public.cleanup_completed_tasks_sql();$$
);
