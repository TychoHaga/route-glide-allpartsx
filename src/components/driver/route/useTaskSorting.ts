import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { logger } from '@/utils/logger';

interface UseTaskSortingParams {
  routeId: string;
  tasks: any[];
  customers: any[];
  suppliers: any[];
  returns: any[];
  routeSupplierIds: string[];
  companyId?: string;
}

const MANUAL_GUARD_MS = 15000;
const ECHO_WINDOW_MS = 4000;

export const useTaskSorting = ({ routeId, tasks, customers, suppliers, returns, routeSupplierIds, companyId }: UseTaskSortingParams) => {
  const [sortedTasks, setSortedTasks] = useState<any[]>([]);
  const [sortOrderVersion, setSortOrderVersion] = useState(0);
  const manualOrderRef = useRef<boolean>(false);
  const manualOrderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastManualWriteRef = useRef<number>(0);
  const lastSortSignatureRef = useRef<string>('');

  // Listen for live external changes to route_customers / route_suppliers
  useEffect(() => {
    if (!routeId) return;
    const handleChange = () => {
      // Ignore echoes of our own writes
      if (Date.now() - lastManualWriteRef.current < ECHO_WINDOW_MS) return;
      // External change: drop the manual guard so the new order applies
      manualOrderRef.current = false;
      if (manualOrderTimerRef.current) {
        clearTimeout(manualOrderTimerRef.current);
        manualOrderTimerRef.current = null;
      }
      setSortOrderVersion(v => v + 1);
    };

    const channel = supabase
      .channel(`route-order-sync-${routeId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_customers', filter: `route_id=eq.${routeId}` }, handleChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_suppliers', filter: `route_id=eq.${routeId}` }, handleChange)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [routeId]);

  const getTaskEntity = useCallback((task: any) => {
    if (task.customer_id) return customers.find(c => c.id === task.customer_id) || null;
    if (task.supplier_id) return suppliers.find(s => s.id === task.supplier_id) || null;
    return null;
  }, [customers, suppliers]);

  // Sort tasks
  useEffect(() => {
    if (manualOrderRef.current) return;

    // Skip if the relevant task set hasn't actually changed (avoids polling-induced re-sorts)
    const signature = tasks
      .filter(t => t.route_id === routeId)
      .map(t => `${t.id}:${t.status}:${t.customer_id || ''}:${t.supplier_id || ''}`)
      .sort()
      .join('|') + '#' + routeSupplierIds.slice().sort().join(',') + '#v' + sortOrderVersion;
    if (signature === lastSortSignatureRef.current) return;
    lastSortSignatureRef.current = signature;

    const loadAndSortTasks = async () => {
      const pendingRouteTasks = tasks.filter(t => t.route_id === routeId && t.status === 'pending');

      const routeReturns = returns.filter(r => r.route_id === routeId && r.status === 'pending');
      const returnTasks = routeReturns.map(returnItem => ({
        id: `return-${returnItem.id}`,
        type: 'return',
        returnData: returnItem,
        customer_id: returnItem.customer_id,
        route_id: returnItem.route_id,
        status: 'pending',
        is_return: true,
        is_note: false
      }));

      const noteTasks = pendingRouteTasks.filter(t => t.is_note);
      const regularTasks = pendingRouteTasks.filter(t => !t.is_note);

      const allRouteTasks = tasks.filter(t => t.route_id === routeId);
      const supplierFallbackTasks = routeSupplierIds
        .filter(supplierId => !allRouteTasks.some(task => task.supplier_id === supplierId))
        .map(supplierId => ({
          id: `route-supplier-${supplierId}`,
          route_id: routeId,
          supplier_id: supplierId,
          status: 'pending',
          is_note: false,
          is_route_link_fallback: true,
        }));

      const learnedOrderMap = new Map<string, number>();
      const savedCustomerOrderMap = new Map<string, number>();
      const savedSupplierOrderMap = new Map<string, number>();

      try {
        const [{ data: learnedData }, { data: rcData }, { data: rsData }] = await Promise.all([
          supabase
            .from('learned_route_order')
            .select('customer_id, avg_position, completion_count')
            .eq('route_id', routeId)
            .gte('completion_count', 3),
          supabase
            .from('route_customers')
            .select('customer_id, sort_order')
            .eq('route_id', routeId)
            .not('sort_order', 'is', null)
            .order('sort_order', { ascending: true }),
          supabase
            .from('route_suppliers')
            .select('supplier_id, sort_order')
            .eq('route_id', routeId)
            .not('sort_order', 'is', null)
            .order('sort_order', { ascending: true }),
        ]);

        learnedData?.forEach(d => learnedOrderMap.set(d.customer_id, Number(d.avg_position)));
        rcData?.forEach(d => savedCustomerOrderMap.set(d.customer_id, d.sort_order ?? 999));
        rsData?.forEach((d: any) => savedSupplierOrderMap.set(d.supplier_id, d.sort_order ?? 999));
      } catch (err) {
        logger.warn('useTaskSorting: Could not fetch sort order data:', err);
      }

      const sortableRegularTasks = [...regularTasks, ...supplierFallbackTasks];

      const getSavedOrder = (t: any): number | undefined => {
        if (t.customer_id) return savedCustomerOrderMap.get(t.customer_id);
        if (t.supplier_id) return savedSupplierOrderMap.get(t.supplier_id);
        return undefined;
      };

      const sortedRegular = [...sortableRegularTasks].sort((a, b) => {
        const savedA = getSavedOrder(a);
        const savedB = getSavedOrder(b);
        if (savedA !== undefined && savedB !== undefined) return savedA - savedB;
        if (savedA !== undefined) return -1;
        if (savedB !== undefined) return 1;

        const custA = a.customer_id;
        const custB = b.customer_id;
        const learnedA = custA ? learnedOrderMap.get(custA) : undefined;
        const learnedB = custB ? learnedOrderMap.get(custB) : undefined;
        if (learnedA !== undefined && learnedB !== undefined) return learnedA - learnedB;
        if (learnedA !== undefined) return -1;
        if (learnedB !== undefined) return 1;

        const entityA = getTaskEntity(a);
        const entityB = getTaskEntity(b);
        const importanceA = (entityA as any)?.importance_score || 50;
        const importanceB = (entityB as any)?.importance_score || 50;
        return importanceB - importanceA;
      });

      setSortedTasks([...noteTasks, ...returnTasks, ...sortedRegular]);
    };

    loadAndSortTasks();
  }, [routeId, tasks, customers, returns, routeSupplierIds, getTaskEntity, sortOrderVersion]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedTasks.findIndex(task => task.id === active.id);
    const newIndex = sortedTasks.findIndex(task => task.id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const newSortedTasks = arrayMove(sortedTasks, oldIndex, newIndex);
    setSortedTasks(newSortedTasks);

    // Activate manual guard and mark write timestamp (echo suppression)
    manualOrderRef.current = true;
    lastManualWriteRef.current = Date.now();
    if (manualOrderTimerRef.current) clearTimeout(manualOrderTimerRef.current);
    manualOrderTimerRef.current = setTimeout(() => { manualOrderRef.current = false; }, MANUAL_GUARD_MS);

    try {
      const customerUpdates: { route_id: string; customer_id: string; sort_order: number }[] = [];
      const supplierUpdates: { route_id: string; supplier_id: string; sort_order: number }[] = [];

      newSortedTasks.forEach((task, index) => {
        if (task.is_note || task.is_return) return;
        if (task.customer_id) {
          customerUpdates.push({ route_id: routeId, customer_id: task.customer_id, sort_order: index });
        } else if (task.supplier_id) {
          supplierUpdates.push({ route_id: routeId, supplier_id: task.supplier_id, sort_order: index });
        }
      });

      // Customers: replace sort_order via delete+insert (existing pattern)
      if (customerUpdates.length > 0) {
        await supabase.from('route_customers').delete().eq('route_id', routeId);
        const { error } = await supabase.from('route_customers').insert(customerUpdates);
        if (error) throw error;
      }

      // Suppliers: update sort_order in place (don't delete — would cascade-delete pending tasks)
      for (const upd of supplierUpdates) {
        const { error } = await supabase
          .from('route_suppliers')
          .update({ sort_order: upd.sort_order })
          .eq('route_id', routeId)
          .eq('supplier_id', upd.supplier_id);
        if (error) logger.warn('Failed to persist supplier sort_order:', error);
      }

      // Refresh echo-suppression timestamp after writes complete
      lastManualWriteRef.current = Date.now();

      // Update learned order for customers
      if (companyId && customerUpdates.length > 0) {
        for (const item of customerUpdates) {
          try {
            const { data: existing } = await supabase
              .from('learned_route_order')
              .select('avg_position, completion_count')
              .eq('route_id', routeId)
              .eq('customer_id', item.customer_id)
              .maybeSingle();

            if (existing) {
              const newCount = existing.completion_count + 1;
              const newAvg = Number(existing.avg_position) + (item.sort_order - Number(existing.avg_position)) / newCount;
              await supabase
                .from('learned_route_order')
                .update({ avg_position: Math.round(newAvg * 100) / 100, completion_count: newCount })
                .eq('route_id', routeId)
                .eq('customer_id', item.customer_id);
            } else {
              await supabase
                .from('learned_route_order')
                .insert({
                  route_id: routeId,
                  customer_id: item.customer_id,
                  company_id: companyId,
                  avg_position: item.sort_order,
                  completion_count: 1,
                });
            }
          } catch (learnErr) {
            logger.warn('Failed to update learned order from drag:', learnErr);
          }
        }
      }
    } catch (error: unknown) {
      console.error('Error updating task order:', error);
      setSortedTasks(sortedTasks);
    }
  };

  return { sortedTasks, setSortedTasks, handleDragEnd, getTaskEntity };
};
