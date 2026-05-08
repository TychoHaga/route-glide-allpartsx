-- FASE 1: Database Aanpassingen voor Granulaire Chauffeur Toegangscontrole

-- 1.1 Nieuwe tabel: driver_customer_access
CREATE TABLE public.driver_customer_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(driver_id, customer_id)
);

-- Index voor performance
CREATE INDEX idx_driver_customer_access_driver ON public.driver_customer_access(driver_id);
CREATE INDEX idx_driver_customer_access_customer ON public.driver_customer_access(customer_id);
CREATE INDEX idx_driver_customer_access_company ON public.driver_customer_access(company_id);

-- Enable RLS
ALTER TABLE public.driver_customer_access ENABLE ROW LEVEL SECURITY;

-- 1.2 RLS Policies

-- A. Routes Policy - Alleen toegewezen routes zichtbaar
DROP POLICY IF EXISTS "Company members can manage routes" ON public.routes;

CREATE POLICY "Drivers see assigned routes only"
ON public.routes FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  (public.has_role(auth.uid(), 'admin'::public.app_role) AND company_id = public.get_user_company_id(auth.uid()))
  OR
  (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
    AND (
      assigned_driver_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.daily_driver_assignments dda
        WHERE dda.route_id = routes.id
        AND dda.assigned_driver_id = auth.uid()
        AND dda.assignment_date = CURRENT_DATE
      )
    )
  )
);

CREATE POLICY "Admins manage company routes"
ON public.routes FOR ALL
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
);

-- B. Customers Policy - Alleen toegewezen klanten zichtbaar
DROP POLICY IF EXISTS "Company members can manage customers" ON public.customers;

CREATE POLICY "Drivers see assigned customers only"
ON public.customers FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  (public.has_role(auth.uid(), 'admin'::public.app_role) AND company_id = public.get_user_company_id(auth.uid()))
  OR
  (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.driver_customer_access dca
      WHERE dca.customer_id = customers.id
      AND dca.driver_id = auth.uid()
    )
  )
);

CREATE POLICY "Admins manage company customers"
ON public.customers FOR ALL
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
);

-- C. Tasks Policy - Filter op route EN klant toegang
DROP POLICY IF EXISTS "Company members can manage tasks" ON public.tasks;

CREATE POLICY "Drivers see assigned tasks only"
ON public.tasks FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR
  (public.has_role(auth.uid(), 'admin'::public.app_role) AND company_id = public.get_user_company_id(auth.uid()))
  OR
  (
    public.has_role(auth.uid(), 'driver'::public.app_role)
    AND company_id = public.get_user_company_id(auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.routes r
        WHERE r.id = tasks.route_id
        AND (
          r.assigned_driver_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.daily_driver_assignments dda
            WHERE dda.route_id = r.id
            AND dda.assigned_driver_id = auth.uid()
            AND dda.assignment_date = CURRENT_DATE
          )
        )
      )
      AND (
        customer_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.driver_customer_access dca
          WHERE dca.customer_id = tasks.customer_id
          AND dca.driver_id = auth.uid()
        )
      )
    )
  )
);

CREATE POLICY "Drivers update assigned tasks"
ON public.tasks FOR UPDATE
USING (
  public.has_role(auth.uid(), 'driver'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.routes r
    WHERE r.id = tasks.route_id
    AND (
      r.assigned_driver_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.daily_driver_assignments dda
        WHERE dda.route_id = r.id
        AND dda.assigned_driver_id = auth.uid()
        AND dda.assignment_date = CURRENT_DATE
      )
    )
  )
);

CREATE POLICY "Drivers insert tasks on assigned routes"
ON public.tasks FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'driver'::public.app_role)
  AND company_id = public.get_user_company_id(auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.routes r
    WHERE r.id = tasks.route_id
    AND (
      r.assigned_driver_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.daily_driver_assignments dda
        WHERE dda.route_id = r.id
        AND dda.assigned_driver_id = auth.uid()
        AND dda.assignment_date = CURRENT_DATE
      )
    )
  )
);

CREATE POLICY "Admins manage company tasks"
ON public.tasks FOR ALL
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (company_id = public.get_user_company_id(auth.uid()) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
);

-- D. RLS Policy voor driver_customer_access
CREATE POLICY "Drivers view own customer access"
ON public.driver_customer_access FOR SELECT
USING (driver_id = auth.uid());

CREATE POLICY "Admins manage customer access"
ON public.driver_customer_access FOR ALL
USING (
  (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  AND (
    company_id = public.get_user_company_id(auth.uid()) 
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
);

-- 1.3 Data Migratie: Geef bestaande chauffeurs automatisch toegang tot klanten van hun routes
INSERT INTO public.driver_customer_access (driver_id, customer_id, company_id)
SELECT DISTINCT 
  r.assigned_driver_id,
  rc.customer_id,
  r.company_id
FROM public.routes r
JOIN public.route_customers rc ON rc.route_id = r.id
WHERE r.assigned_driver_id IS NOT NULL
AND NOT EXISTS (
  SELECT 1 FROM public.driver_customer_access dca
  WHERE dca.driver_id = r.assigned_driver_id
  AND dca.customer_id = rc.customer_id
)
ON CONFLICT (driver_id, customer_id) DO NOTHING;