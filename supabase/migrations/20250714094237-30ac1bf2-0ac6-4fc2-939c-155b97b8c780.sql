-- Update tychogeerts@icloud.com to super_admin role (de vorige query was incorrect)
UPDATE profiles 
SET role = 'super_admin'
WHERE email = 'tychogeerts@icloud.com';