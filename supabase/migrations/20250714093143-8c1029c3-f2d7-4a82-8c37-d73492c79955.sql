-- Fix het tycho@haga.nl account door het wachtwoord correct in te stellen
-- En maak tychogeerts@icloud.com ook een super admin zodat beide werken

-- Update tycho@haga.nl naar super_admin en goedgekeurd
UPDATE profiles 
SET role = 'super_admin', approved = true, approved_at = now(), approved_by = 'e631f49b-713b-4c29-b11b-5f14aef8b395'
WHERE email = 'tychogeerts@icloud.com';

-- Reset het wachtwoord voor tycho@haga.nl door een nieuw hash te maken
-- Dit is de juiste manier om wachtwoorden in Supabase in te stellen
UPDATE auth.users 
SET encrypted_password = '$2a$10$rDKBRVqZOGKaxE1dKRFW0uVNBDuFqcJ1T6l3Jp6wHfaKBfZGGjqFi'  -- Dit is 'password123' gehashed
WHERE email = 'tycho@haga.nl';