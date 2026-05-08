import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Customer } from '@/types';

const CUSTOMERS_KEY = ['customers'] as const;

export function useCustomersQuery() {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...CUSTOMERS_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Customer[];
    },
    enabled: canQueryCompanyData,
  });

  const addMutation = useMutation({
    mutationFn: async ({ customerData, companyIdOverride }: { customerData: Omit<Customer, 'id' | 'company_id' | 'created_at' | 'updated_at'>; companyIdOverride?: string }) => {
      const effectiveCompanyId = companyIdOverride || user?.company_id;
      if (!effectiveCompanyId) throw new Error('Geen bedrijf gekoppeld');
      const { data, error } = await supabase
        .from('customers')
        .insert({ ...customerData, company_id: effectiveCompanyId })
        .select()
        .single();
      if (error) throw error;
      return data as Customer;
    },
    onSuccess: (newCustomer) => {
      queryClient.setQueryData<Customer[]>(queryKey, (old) => [newCustomer, ...(old || [])]);
      toast({ title: 'Klant toegevoegd', description: `Klant "${newCustomer.name}" is succesvol toegevoegd.` });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon klant niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: customerData }: { id: string; data: Partial<Customer> }) => {
      const { data, error } = await supabase
        .from('customers')
        .update(customerData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Customer;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Customer[]>(queryKey, (old) =>
        (old || []).map(c => c.id === updated.id ? updated : c)
      );
      toast({ title: 'Klant bijgewerkt', description: 'De klantgegevens zijn succesvol bijgewerkt.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon klant niet bijwerken.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('customers').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Customer[]>(queryKey, (old) =>
        (old || []).filter(c => c.id !== id)
      );
      toast({ title: 'Klant verwijderd', description: 'De klant is succesvol verwijderd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon klant niet verwijderen.', variant: 'destructive' });
    },
  });

  return {
    customers: query.data || [],
    isLoading: query.isLoading,
    addCustomer: async (data: Omit<Customer, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => {
      try { return await addMutation.mutateAsync({ customerData: data, companyIdOverride }); } catch { return null; }
    },
    updateCustomer: async (id: string, data: Partial<Customer>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    deleteCustomer: async (id: string) => {
      await deleteMutation.mutateAsync(id);
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
