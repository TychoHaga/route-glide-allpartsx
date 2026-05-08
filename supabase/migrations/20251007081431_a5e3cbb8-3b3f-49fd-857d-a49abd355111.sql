-- Fase 1: Complete Database Migratie voor Beveiligde Role Structuur
-- Deze migratie creëert een separate user_roles tabel en security definer functies

-- Stap 1: Creëer nieuwe app_role enum
CREATE TYPE public.app_role AS ENUM ('super_admin', 'admin', 'driver');

-- Stap 2: Creëer user_roles tabel
CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role public.app_role NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL,
    assigned_by uuid REFERENCES auth.users(id),
    company_id uuid REFERENCES public.companies(id),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Indices voor snelle lookups
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_company_id ON public.user_roles(company_id);
CREATE INDEX idx_user_roles_role ON public.user_roles(role);

-- Stap 3: Migreer bestaande roles van profiles naar user_roles
INSERT INTO public.user_roles (user_id, role, company_id, assigned_at)
SELECT 
    id, 
    CASE role::text
        WHEN 'super_admin' THEN 'super_admin'::public.app_role
        WHEN 'admin' THEN 'admin'::public.app_role
        WHEN 'driver' THEN 'driver'::public.app_role
    END,
    company_id,
    created_at
FROM public.profiles
WHERE role IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- Stap 4: Creëer Security Definer Functies

-- Functie om te checken of user een specifieke rol heeft
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Functie om de primaire rol van een user op te halen (hoogste privilege)
CREATE OR REPLACE FUNCTION public.get_user_primary_role(_user_id uuid)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY 
    CASE role
      WHEN 'super_admin'::public.app_role THEN 1
      WHEN 'admin'::public.app_role THEN 2
      WHEN 'driver'::public.app_role THEN 3
    END
  LIMIT 1
$$;

-- Functie om alle roles van een user op te halen
CREATE OR REPLACE FUNCTION public.get_user_roles_array(_user_id uuid)
RETURNS public.app_role[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ARRAY_AGG(role ORDER BY 
    CASE role
      WHEN 'super_admin'::public.app_role THEN 1
      WHEN 'admin'::public.app_role THEN 2
      WHEN 'driver'::public.app_role THEN 3
    END
  )
  FROM public.user_roles
  WHERE user_id = _user_id
$$;

-- Update bestaande get_user_role functie voor backwards compatibility (GEEN DROP)
CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    CASE public.get_user_primary_role(user_id)
      WHEN 'super_admin'::public.app_role THEN 'super_admin'::public.user_role
      WHEN 'admin'::public.app_role THEN 'admin'::public.user_role
      WHEN 'driver'::public.app_role THEN 'driver'::public.user_role
    END
$$;

-- Update de is_admin_or_super_admin functie (GEEN DROP)
CREATE OR REPLACE FUNCTION public.is_admin_or_super_admin(user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    public.has_role(user_id, 'admin'::public.app_role) OR 
    public.has_role(user_id, 'super_admin'::public.app_role)
  ) AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = user_id 
    AND approved = true
    AND is_active = true
  );
$$;

-- Stap 5: RLS Policies voor user_roles tabel

-- Super admins kunnen alle roles zien
CREATE POLICY "super_admins_view_all_roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'super_admin'::public.app_role));

-- Admins kunnen roles zien binnen hun company
CREATE POLICY "admins_view_company_roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
);

-- Users kunnen hun eigen roles zien
CREATE POLICY "users_view_own_roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- ALLEEN super admins kunnen roles aanmaken/wijzigen/verwijderen
CREATE POLICY "only_super_admins_manage_roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'super_admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'super_admin'::public.app_role));

-- Stap 6: Update handle_new_user trigger voor nieuwe users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_company_id uuid;
BEGIN
  -- Haal role en company_id op uit metadata
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'driver'::public.app_role);
  v_company_id := COALESCE((NEW.raw_user_meta_data->>'company_id')::uuid, NULL);
  
  -- Creëer profile ZONDER role kolom
  INSERT INTO public.profiles (id, email, name, approved, company_id, is_active, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    false,
    v_company_id,
    true,
    v_role::text::public.user_role -- Backwards compatibility
  );
  
  -- Voeg role toe aan user_roles tabel
  INSERT INTO public.user_roles (user_id, role, company_id, assigned_at)
  VALUES (
    NEW.id,
    v_role,
    v_company_id,
    now()
  )
  ON CONFLICT (user_id, role) DO NOTHING;
  
  RETURN NEW;
EXCEPTION
  WHEN others THEN
    RAISE LOG 'Error in handle_new_user: %', SQLERRM;
    RAISE;
END;
$$;

-- Trigger voor updated_at kolom op user_roles
CREATE TRIGGER update_user_roles_updated_at
BEFORE UPDATE ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Audit log functie voor role changes
CREATE OR REPLACE FUNCTION public.log_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.log_audit_event(
      'role_assigned',
      'user_roles',
      NEW.id,
      NULL,
      to_jsonb(NEW)
    );
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.log_audit_event(
      'role_removed',
      'user_roles',
      OLD.id,
      to_jsonb(OLD),
      NULL
    );
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.log_audit_event(
      'role_updated',
      'user_roles',
      NEW.id,
      to_jsonb(OLD),
      to_jsonb(NEW)
    );
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Trigger voor audit logging van role changes
CREATE TRIGGER audit_role_changes
AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.log_role_change();