-- Create feedback table for admin questions and suggestions
CREATE TABLE public.feedback (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_number TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can create feedback for their company" 
ON public.feedback 
FOR INSERT 
WITH CHECK (company_id = get_user_company_id(auth.uid()) AND user_id = auth.uid());

CREATE POLICY "Users can view their own feedback" 
ON public.feedback 
FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "Super admins can manage all feedback" 
ON public.feedback 
FOR ALL 
USING (get_user_role(auth.uid()) = 'super_admin'::user_role);

-- Add foreign key constraints
ALTER TABLE public.feedback 
ADD CONSTRAINT feedback_company_id_fkey 
FOREIGN KEY (company_id) REFERENCES public.companies(id);

ALTER TABLE public.feedback 
ADD CONSTRAINT feedback_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(id);

-- Add trigger for updating updated_at
CREATE TRIGGER update_feedback_updated_at
BEFORE UPDATE ON public.feedback
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();