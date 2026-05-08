
-- Remove broken cron job and create new SQL-based one
SELECT cron.unschedule('auto-create-supplier-tasks-daily');
SELECT cron.schedule(
  'auto-create-supplier-tasks-sql',
  '0 6 * * *',
  $$SELECT public.auto_create_supplier_tasks_sql();$$
);
