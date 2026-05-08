
-- Unschedule the broken cron job and create a new one that calls SQL directly
SELECT cron.unschedule('cleanup-completed-tasks-every-15m');
