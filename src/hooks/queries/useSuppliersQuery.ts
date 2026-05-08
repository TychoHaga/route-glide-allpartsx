import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Supplier } from '@/types';

const SUPPLIERS_KEY = ['suppliers'] as const;

export function useSuppliersQuery(options?: { enabled?: boolean }) {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...SUPPLIERS_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Supplier[];
    },
    enabled: canQueryCompanyData && (options?.enabled !== false),
  });

  const addMutation = useMutation({
    mutationFn: async ({ supplierData, companyIdOverride }: { supplierData: Omit<Supplier, 'id' | 'company_id' | 'created_at' | 'updated_at'>; companyIdOverride?: string }) => {
      const effectiveCompanyId = companyIdOverride || user?.company_id;
      if (!effectiveCompanyId) throw new Error('Geen bedrijf gekoppeld');
      const { data, error } = await supabase
        .from('suppliers')
        .insert({ ...supplierData, company_id: effectiveCompanyId })
        .select()
        .single();
      if (error) throw error;
      return data as Supplier;
    },
    onSuccess: (newSupplier) => {
      queryClient.setQueryData<Supplier[]>(queryKey, (old) => [newSupplier, ...(old || [])]);
      toast({ title: 'Leverancier toegevoegd', description: `Leverancier "${newSupplier.name}" is succesvol toegevoegd.` });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon leverancier niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: supplierData }: { id: string; data: Partial<Supplier> }) => {
      const { data, error } = await supabase
        .from('suppliers')
        .update(supplierData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Supplier;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Supplier[]>(queryKey, (old) =>
        (old || []).map(s => s.id === updated.id ? updated : s)
      );
      toast({ title: 'Leverancier bijgewerkt', description: 'De leveranciergegevens zijn succesvol bijgewerkt.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon leverancier niet bijwerken.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('suppliers').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Supplier[]>(queryKey, (old) =>
        (old || []).filter(s => s.id !== id)
      );
      toast({ title: 'Leverancier verwijderd', description: 'De leverancier is succesvol verwijderd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon leverancier niet verwijderen.', variant: 'destructive' });
    },
  });

  return {
    suppliers: query.data || [],
    isLoading: query.isLoading,
    addSupplier: async (data: Omit<Supplier, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => {
      await addMutation.mutateAsync({ supplierData: data, companyIdOverride });
    },
    updateSupplier: async (id: string, data: Partial<Supplier>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    deleteSupplier: async (id: string) => {
      await deleteMutation.mutateAsync(id);
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
