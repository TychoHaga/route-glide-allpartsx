-- Add is_note column to tasks table to distinguish note tasks from regular delivery tasks
ALTER TABLE tasks 
ADD COLUMN is_note boolean DEFAULT false,
ADD COLUMN note_text text;

-- Create index for faster querying of note tasks
CREATE INDEX idx_tasks_is_note ON tasks(is_note) WHERE is_note = true;

-- Make customer_id nullable for note tasks (they don't need a real customer)
ALTER TABLE tasks 
ALTER COLUMN customer_id DROP NOT NULL;