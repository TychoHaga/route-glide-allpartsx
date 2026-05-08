-- Add phone_number column to profiles table for driver contact numbers
ALTER TABLE profiles ADD COLUMN phone_number TEXT;

COMMENT ON COLUMN profiles.phone_number IS 'Contact phone number for the user/driver to call (e.g., dispatcher, manager, or company hotline)';