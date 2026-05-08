-- 1) Add company_id to customer_visit_history
ALTER TABLE public.customer_visit_history
  ADD COLUMN IF NOT EXISTS company_id uuid;

-- Backfill from customers / suppliers
UPDATE public.customer_visit_history cvh
SET company_id = c.company_id
FROM public.customers c
WHERE cvh.customer_id = c.id AND cvh.company_id IS NULL;

UPDATE public.customer_visit_history cvh
SET company_id = s.company_id
FROM public.suppliers s
WHERE cvh.supplier_id = s.id AND cvh.company_id IS NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_cvh_customer_created
  ON public.customer_visit_history (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cvh_company_created
  ON public.customer_visit_history (company_id, created_at DESC);

-- 2) Allow customers to view their own history (last 7 days)
DROP POLICY IF EXISTS "Customers can view their own visit history (7d)" ON public.customer_visit_history;
CREATE POLICY "Customers can view their own visit history (7d)"
  ON public.customer_visit_history
  FOR SELECT
  USING (
    has_role(auth.uid(), 'customer'::app_role)
    AND customer_id = get_user_customer_id(auth.uid())
    AND created_at >= (now() - interval '7 days')
  );

-- 3) Update can_view_task_photo to fall back on customer_visit_history when task is gone
CREATE OR REPLACE FUNCTION public.can_view_task_photo(_user_id uuid, _file_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _task_id uuid;
  _task_company_id uuid;
  _user_company_id uuid;
  _visit_company_id uuid;
  _visit_customer_id uuid;
  _user_customer_id uuid;
BEGIN
  IF public.has_role(_user_id, 'super_admin'::app_role) THEN
    RETURN true;
  END IF;

  SELECT company_id INTO _user_company_id
  FROM public.profiles
  WHERE id = _user_id AND is_active = true AND approved = true;

  BEGIN
    _task_id := split_part(_file_path, '/', 1)::uuid;
  EXCEPTION WHEN OTHERS THEN
    _task_id := NULL;
  END;

  IF _task_id IS NOT NULL THEN
    SELECT company_id INTO _task_company_id
    FROM public.tasks
    WHERE id = _task_id;
  END IF;

  -- Task still exists: original behaviour
  IF _task_company_id IS NOT NULL THEN
    IF _user_company_id IS NULL THEN
      RETURN false;
    END IF;
    RETURN _task_company_id = _user_company_id;
  END IF;

  -- Task is gone -> fall back on customer_visit_history (last 7 days)
  SELECT company_id, customer_id
    INTO _visit_company_id, _visit_customer_id
  FROM public.customer_visit_history
  WHERE _file_path = ANY (photos)
    AND created_at >= (now() - interval '7 days')
  ORDER BY created_at DESC
  LIMIT 1;

  IF _visit_company_id IS NULL AND _visit_customer_id IS NULL THEN
    -- No history record: only admin/balie can still peek
    RETURN public.is_admin_or_super_admin(_user_id) OR public.has_role(_user_id, 'balie'::app_role);
  END IF;

  -- Company member access
  IF _user_company_id IS NOT NULL AND _visit_company_id = _user_company_id THEN
    RETURN true;
  END IF;

  -- Customer access
  IF public.has_role(_user_id, 'customer'::app_role) THEN
    _user_customer_id := public.get_user_customer_id(_user_id);
    IF _user_customer_id IS NOT NULL AND _user_customer_id = _visit_customer_id THEN
      RETURN true;
    END IF;
  END IF;

  RETURN false;
END;
$function$;