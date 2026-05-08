
-- Eerst controleren we of er al een super admin bestaat
SELECT email, role FROM profiles WHERE role = 'super_admin';

-- Als er geen super admin is, maken we tycho@haga.nl een super admin
-- Eerst voegen we een super_admin waarde toe aan het user_role enum als die er nog niet is
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'user_role' AND e.enumlabel = 'super_admin') THEN
        ALTER TYPE user_role ADD VALUE 'super_admin';
    END IF;
END $$;

-- Nu maken we tycho@haga.nl een super admin (als deze gebruiker bestaat)
UPDATE profiles 
SET role = 'super_admin' 
WHERE email = 'tycho@haga.nl';

-- Als tycho@haga.nl nog niet bestaat, voegen we hem toe aan auth.users en profiles
-- Let op: dit werkt alleen als de gebruiker al een account heeft aangemaakt
INSERT INTO profiles (id, email, name, role, is_active)
SELECT gen_random_uuid(), 'tycho@haga.nl', 'Tycho Haga', 'super_admin', true
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE email = 'tycho@haga.nl');
