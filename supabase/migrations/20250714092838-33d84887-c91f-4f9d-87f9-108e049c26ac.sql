-- Reset password voor tycho@haga.nl account
-- We gaan het wachtwoord instellen op 'admin123'
UPDATE auth.users 
SET encrypted_password = crypt('admin123', gen_salt('bf'))
WHERE email = 'tycho@haga.nl';