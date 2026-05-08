import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import type { Task } from '@/types';

const TASKS_KEY = ['tasks'] as const;

export function useTasksQuery() {
  const { user, canQueryCompanyData } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const queryKey = [...TASKS_KEY, user?.id ?? 'anonymous'] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Task[];
    },
    enabled: canQueryCompanyData,
    // Polling fallback: refetch every 5s to catch any realtime misses on mobile wake/reconnect
    refetchInterval: 30_000,
    refetchOnReconnect: true,
  });

  const addMutation = useMutation({
    mutationFn: async ({ taskData, companyIdOverride }: { taskData: Omit<Task, 'id' | 'company_id' | 'created_at' | 'updated_at'>; companyIdOverride?: string }) => {
      const effectiveCompanyId = companyIdOverride || user?.company_id;
      if (!effectiveCompanyId) throw new Error('Geen bedrijf gekoppeld');
      const { data, error } = await supabase
        .from('tasks')
        .insert({ ...taskData, company_id: effectiveCompanyId })
        .select()
        .single();
      if (error) throw error;
      return data as Task;
    },
    onSuccess: (newTask) => {
      queryClient.setQueryData<Task[]>(queryKey, (old) => [newTask, ...(old || [])]);
      toast({ title: 'Taak toegevoegd', description: 'De taak is succesvol toegevoegd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon taak niet toevoegen.', variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data: taskData }: { id: string; data: Partial<Task> }) => {
      // Don't use .select().single() after update — the SELECT RLS policy for
      // drivers is stricter than UPDATE (requires driver_customer_access) which
      // causes the post-update select to fail even though the update itself succeeds.
      const { error } = await supabase
        .from('tasks')
        .update(taskData)
        .eq('id', id);
      if (error) throw error;
      return { id, ...taskData } as Partial<Task> & { id: string };
    },
    onSuccess: (updated) => {
      // Optimistically merge the partial update into the cache
      queryClient.setQueryData<Task[]>(queryKey, (old) =>
        (old || []).map(t => t.id === updated.id ? { ...t, ...updated } : t)
      );
      // Also refetch in the background to get the full row
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon taak niet bijwerken.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Task[]>(queryKey, (old) =>
        (old || []).filter(t => t.id !== id)
      );
      toast({ title: 'Taak verwijderd', description: 'De taak is succesvol verwijderd.' });
    },
    onError: (error: any) => {
      toast({ title: 'Fout', description: error.message || 'Kon taak niet verwijderen.', variant: 'destructive' });
    },
  });

  return {
    tasks: query.data || [],
    isLoading: query.isLoading,
    addTask: async (data: Omit<Task, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => {
      await addMutation.mutateAsync({ taskData: data, companyIdOverride });
    },
    updateTask: async (id: string, data: Partial<Task>) => {
      await updateMutation.mutateAsync({ id, data });
    },
    deleteTask: async (id: string) => {
      await deleteMutation.mutateAsync(id);
    },
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
