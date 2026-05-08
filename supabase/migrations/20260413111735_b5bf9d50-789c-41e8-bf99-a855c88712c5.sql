-- Fix de user_roles records waar company_id ontbreekt door deze te vullen vanuit het profiel
UPDATE public.user_roles ur
SET company_id = p.company_id
FROM public.profiles p
WHERE ur.user_id = p.id
  AND ur.company_id IS NULL
  AND p.company_id IS NOT NULL;