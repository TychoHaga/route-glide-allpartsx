-- Add columns for automatic time tracking settings
ALTER TABLE company_time_settings 
ADD COLUMN IF NOT EXISTS auto_start_time TIME DEFAULT '08:00:00',
ADD COLUMN IF NOT EXISTS auto_stop_time TIME DEFAULT '17:00:00',
ADD COLUMN IF NOT EXISTS auto_tracking_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS idle_timeout_minutes INTEGER DEFAULT 15;

-- Add columns to time_entries for automatic tracking
ALTER TABLE time_entries 
ADD COLUMN IF NOT EXISTS auto_started BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS auto_stopped BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS last_location_update TIMESTAMP WITH TIME ZONE;