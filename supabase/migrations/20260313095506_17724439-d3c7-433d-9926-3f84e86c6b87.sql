SELECT cron.schedule(
  'cleanup-completed-tasks-every-15m',
  '*/15 * * * *',
  $$ SELECT public.call_edge_function_with_auth('cleanup-completed-tasks'); $$
);