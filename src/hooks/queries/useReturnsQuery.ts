import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Return } from '@/types';

const RETURNS_KEY = ['returns'] as const;

export function useReturnsQuery() {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...RETURNS_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('returns')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Return[];
    },
    enabled: canQueryCompanyData,
  });

  const addMutation = useMutation({
    mutationFn: async ({ returnData, companyIdOverride }: { returnData: Omit<Return, 'id' | 'company_id' | 'created_at' | 'updated_at'>; companyIdOverride?: string }) => {
      const effectiveCompanyId = companyIdOverride || user?.company_id;
      if (!effectiveCompanyId) throw new Error('Geen bedrijf gekoppeld');
      const { data, error } = await supabase
        .from('returns')
        .insert({ ...returnData, company_id: effectiveCompanyId })
        .select()
        .single();
      if (error) throw error;
      return data as Return;
    },
    onSuccess: (newReturn) => {
      queryClient.setQueryData<Return[]>(queryKey, (old) => [newReturn, ...(old || [])]);
      toast({ title: 'Retour toegevoegd', description: 'De retour is succesvol toegevoegd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon retour niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: returnData }: { id: string; data: Partial<Return> }) => {
      const { data, error } = await supabase
        .from('returns')
        .update(returnData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Return;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Return[]>(queryKey, (old) =>
        (old || []).map(r => r.id === updated.id ? updated : r)
      );
      toast({ title: 'Retour bijgewerkt', description: 'De retourgegevens zijn succesvol bijgewerkt.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon retour niet bijwerken.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('returns').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Return[]>(queryKey, (old) =>
        (old || []).filter(r => r.id !== id)
      );
      toast({ title: 'Retour verwijderd', description: 'De retour is succesvol verwijderd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon retour niet verwijderen.', variant: 'destructive' });
    },
  });

  return {
    returns: query.data || [],
    isLoading: query.isLoading,
    addReturn: async (data: Omit<Return, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => {
      await addMutation.mutateAsync({ returnData: data, companyIdOverride });
    },
    updateReturn: async (id: string, data: Partial<Return>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    deleteReturn: async (id: string) => {
      await deleteMutation.mutateAsync(id);
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
