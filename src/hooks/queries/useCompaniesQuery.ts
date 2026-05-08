import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Company } from '@/types';

const COMPANIES_KEY = ['companies'] as const;

export function useCompaniesQuery(options?: { enabled?: boolean }) {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...COMPANIES_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Company[];
    },
    enabled: canQueryCompanyData && (options?.enabled !== false),
  });

  const addMutation = useMutation({
    mutationFn: async (companyData: Omit<Company, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('companies')
        .insert(companyData)
        .select()
        .single();
      if (error) throw error;
      return data as Company;
    },
    onSuccess: (newCompany) => {
      queryClient.setQueryData<Company[]>(queryKey, (old) => [newCompany, ...(old || [])]);
      toast({ title: 'Bedrijf toegevoegd', description: `Bedrijf "${newCompany.name}" is succesvol toegevoegd.` });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon bedrijf niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: companyData }: { id: string; data: Partial<Company> }) => {
      const { data, error } = await supabase
        .from('companies')
        .update(companyData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Company;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Company[]>(queryKey, (old) =>
        (old || []).map(c => c.id === updated.id ? updated : c)
      );
      toast({ title: 'Bedrijf bijgewerkt', description: 'De bedrijfsgegevens zijn succesvol bijgewerkt.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon bedrijf niet bijwerken.', variant: 'destructive' });
    },
  });

  return {
    companies: query.data || [],
    isLoading: query.isLoading,
    addCompany: async (data: Omit<Company, 'id' | 'created_at' | 'updated_at'>) => {
      await addMutation.mutateAsync(data);
    },
    updateCompany: async (id: string, data: Partial<Company>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
