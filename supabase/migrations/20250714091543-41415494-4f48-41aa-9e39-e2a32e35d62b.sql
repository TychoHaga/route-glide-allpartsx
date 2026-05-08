-- Approve the tycho@haga.nl account as super admin
UPDATE public.profiles 
SET approved = true, 
    approved_at = now(),
    approved_by = id  -- Self-approved
WHERE email = 'tycho@haga.nl';