
-- Opschonen van duplicate taken
-- Behoud de nieuwste taak per (route_id, customer_id, status) combinatie
WITH duplicate_tasks AS (
  SELECT 
    id,
    ROW_NUMBER() OVER (
      PARTITION BY route_id, customer_id, status 
      ORDER BY created_at DESC
    ) as rn
  FROM public.tasks
  WHERE customer_id IS NOT NULL
    AND is_note IS NOT TRUE
)
DELETE FROM public.tasks
WHERE id IN (
  SELECT id 
  FROM duplicate_tasks 
  WHERE rn > 1
);

-- Voeg unique constraint toe voor pending taken
-- Voorkomt dat er meerdere pending taken zijn voor dezelfde klant op dezelfde route
CREATE UNIQUE INDEX IF NOT EXISTS tasks_unique_pending_customer_route 
ON public.tasks (route_id, customer_id) 
WHERE customer_id IS NOT NULL 
  AND status = 'pending' 
  AND (is_note IS NULL OR is_note = FALSE);
