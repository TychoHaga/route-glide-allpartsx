-- Create table for admin navigation preferences (per user, not per company)
CREATE TABLE IF NOT EXISTS public.admin_navigation_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  navigation_structure JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.admin_navigation_preferences ENABLE ROW LEVEL SECURITY;

-- Users can manage their own navigation preferences
CREATE POLICY "Users can manage own navigation preferences"
  ON public.admin_navigation_preferences
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add updated_at trigger
CREATE TRIGGER update_admin_navigation_preferences_updated_at
  BEFORE UPDATE ON public.admin_navigation_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add helpful comment
COMMENT ON TABLE public.admin_navigation_preferences IS 'Stores custom navigation structure per admin user, allowing them to reorder menu items and create custom folders';
COMMENT ON COLUMN public.admin_navigation_preferences.navigation_structure IS 'JSONB array of menu items with custom order and folders: [{id, label, icon, order, folderId}, {id: "folder-1", label: "My Folder", type: "folder", items: [...]}]';