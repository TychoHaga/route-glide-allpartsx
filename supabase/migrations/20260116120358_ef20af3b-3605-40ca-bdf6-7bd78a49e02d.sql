-- Remove all existing cleanup-completed-tasks-daily jobs (both old and new)
SELECT cron.unschedule('cleanup-completed-tasks-daily');

-- Re-schedule with the correct service role auth version
SELECT cron.schedule(
  'cleanup-completed-tasks-daily',
  '59 23 * * *',
  $$ SELECT public.call_edge_function_with_auth('cleanup-completed-tasks'); $$
);