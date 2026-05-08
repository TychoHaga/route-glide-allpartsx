
-- Opschonen orphaned driver_route_order records
DELETE FROM public.driver_route_order
WHERE route_id NOT IN (SELECT id FROM public.routes);

-- Drop de bestaande foreign key constraint
ALTER TABLE public.driver_route_order
DROP CONSTRAINT IF EXISTS driver_route_order_route_id_fkey;

-- Voeg nieuwe foreign key constraint toe met CASCADE DELETE
ALTER TABLE public.driver_route_order
ADD CONSTRAINT driver_route_order_route_id_fkey 
FOREIGN KEY (route_id) 
REFERENCES public.routes(id) 
ON DELETE CASCADE;

-- Drop de bestaande driver_id foreign key constraint
ALTER TABLE public.driver_route_order
DROP CONSTRAINT IF EXISTS driver_route_order_driver_id_fkey;

-- Voeg nieuwe foreign key constraint toe met CASCADE DELETE
ALTER TABLE public.driver_route_order
ADD CONSTRAINT driver_route_order_driver_id_fkey 
FOREIGN KEY (driver_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;
