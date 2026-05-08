
-- Add foreign key from customer_delivery_tracking.task_id to tasks.id
ALTER TABLE public.customer_delivery_tracking
ADD CONSTRAINT fk_customer_delivery_tracking_task
FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE SET NULL;

-- Allow customers to view task evidence (photos/signatures) for their deliveries
CREATE POLICY "Customers can view their delivery task evidence"
ON public.tasks FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'customer'::app_role)
  AND EXISTS (
    SELECT 1 FROM customer_delivery_tracking cdt
    WHERE cdt.task_id = tasks.id
    AND cdt.customer_id = get_user_customer_id(auth.uid())
  )
);
