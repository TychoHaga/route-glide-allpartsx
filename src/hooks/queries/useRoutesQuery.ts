import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Route } from '@/types';

const ROUTES_KEY = ['routes'] as const;

export function useRoutesQuery() {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...ROUTES_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('routes')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Route[];
    },
    enabled: canQueryCompanyData,
  });

  const addMutation = useMutation({
    mutationFn: async ({ routeData, companyIdOverride }: { routeData: Omit<Route, 'id' | 'company_id' | 'created_at' | 'updated_at'>; companyIdOverride?: string }) => {
      const effectiveCompanyId = companyIdOverride || user?.company_id;
      if (!effectiveCompanyId) throw new Error('Geen bedrijf gekoppeld');
      const { customers, suppliers, start_address, end_address, ...dbData } = routeData as any;
      const { data, error } = await supabase
        .from('routes')
        .insert({ ...dbData, company_id: effectiveCompanyId })
        .select()
        .single();
      if (error) throw error;
      return data as Route;
    },
    onSuccess: (newRoute) => {
      queryClient.setQueryData<Route[]>(queryKey, (old) => [newRoute, ...(old || [])]);
      toast({ title: 'Route toegevoegd', description: `Route "${newRoute.name}" is succesvol toegevoegd.` });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon route niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: routeData }: { id: string; data: Partial<Route> }) => {
      const { customers, suppliers, start_address, end_address, ...dbData } = routeData as any;
      const { data, error } = await supabase
        .from('routes')
        .update(dbData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Route;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Route[]>(queryKey, (old) =>
        (old || []).map(r => r.id === updated.id ? updated : r)
      );
      toast({ title: 'Route bijgewerkt', description: 'De routegegevens zijn succesvol bijgewerkt.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon route niet bijwerken.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('routes').update({ is_active: false }).eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Route[]>(queryKey, (old) =>
        (old || []).filter(r => r.id !== id)
      );
      toast({ title: 'Route verwijderd', description: 'De route is succesvol verwijderd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon route niet verwijderen.', variant: 'destructive' });
    },
  });

  const assignDriverMutation = useMutation({
    mutationFn: async ({ routeId, driverId }: { routeId: string; driverId: string }) => {
      const { data, error } = await supabase
        .from('routes')
        .update({ assigned_driver_id: driverId })
        .eq('id', routeId)
        .select()
        .single();
      if (error) throw error;
      return data as Route;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Route[]>(queryKey, (old) =>
        (old || []).map(r => r.id === updated.id ? updated : r)
      );
      toast({ title: 'Chauffeur toegewezen', description: 'De chauffeur is succesvol aan de route toegewezen.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon chauffeur niet toewijzen.', variant: 'destructive' });
    },
  });

  return {
    routes: query.data || [],
    isLoading: query.isLoading,
    addRoute: async (data: Omit<Route, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => {
      await addMutation.mutateAsync({ routeData: data, companyIdOverride });
    },
    updateRoute: async (id: string, data: Partial<Route>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    deleteRoute: async (id: string) => {
      await deleteMutation.mutateAsync(id);
    },
    assignDriverToRoute: async (routeId: string, driverId: string) => {
      await assignDriverMutation.mutateAsync({ routeId, driverId });
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
