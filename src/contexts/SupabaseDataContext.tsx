
import React, { createContext, useContext, ReactNode, useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { useToast } from '@/hooks/use-toast';
import { useCustomersQuery } from '@/hooks/queries/useCustomersQuery';
import { useRoutesQuery } from '@/hooks/queries/useRoutesQuery';
import { useTasksQuery } from '@/hooks/queries/useTasksQuery';
import { useReturnsQuery } from '@/hooks/queries/useReturnsQuery';
import { useSuppliersQuery } from '@/hooks/queries/useSuppliersQuery';
import { useCompaniesQuery } from '@/hooks/queries/useCompaniesQuery';
import { Customer, Route, Task, Return, Supplier, Company } from '@/types';
import { optimizeRouteAutomatically } from '@/utils/automaticRouteOptimization';
import { logger, getErrorMessage } from '@/utils/logger';
import { setRealtimeStatus } from '@/hooks/useRealtimeStatus';

interface SupabaseDataContextType {
  customers: Customer[];
  routes: Route[];
  tasks: Task[];
  returns: Return[];
  suppliers: Supplier[];
  companies: Company[];
  loading: boolean;
  addCustomer: (customer: Omit<Customer, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => Promise<Customer | null>;
  updateCustomer: (id: string, customer: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  addRoute: (route: Omit<Route, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => Promise<void>;
  updateRoute: (id: string, route: Partial<Route>) => Promise<void>;
  deleteRoute: (id: string) => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => Promise<void>;
  updateTask: (id: string, task: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addReturn: (returnItem: Omit<Return, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => Promise<void>;
  updateReturn: (id: string, returnItem: Partial<Return>) => Promise<void>;
  deleteReturn: (id: string) => Promise<void>;
  addSupplier: (supplier: Omit<Supplier, 'id' | 'company_id' | 'created_at' | 'updated_at'>, companyIdOverride?: string) => Promise<void>;
  updateSupplier: (id: string, supplier: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  addCompany: (company: Omit<Company, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
  updateCompany: (id: string, company: Partial<Company>) => Promise<void>;
  assignDriverToRoute: (routeId: string, driverId: string) => Promise<void>;
  addCustomerToRoute: (routeId: string, customerId: string) => Promise<void>;
  addSupplierToRoute: (routeId: string, supplierId: string) => Promise<void>;
  getDepotAddress: () => string;
  syncData: () => Promise<void>;
}

const SupabaseDataContext = createContext<SupabaseDataContextType | undefined>(undefined);

export const useSupabaseData = () => {
  const context = useContext(SupabaseDataContext);
  if (!context) {
    throw new Error('useSupabaseData must be used within a SupabaseDataProvider');
  }
  return context;
};

export const SupabaseDataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, session, isReady } = useAuthReady();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Determine if user needs admin-level data (companies)
  const isAdminUser = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'balie';
  // Drivers also need suppliers loaded so supplier tasks render correctly in their route view
  const needsSuppliers = isAdminUser || user?.roles?.includes('driver') || user?.role === 'driver';

  // Use React Query hooks for all data - drivers skip admin-only queries
  const customersQuery = useCustomersQuery();
  const routesQuery = useRoutesQuery();
  const tasksQuery = useTasksQuery();
  const returnsQuery = useReturnsQuery();
  const suppliersQuery = useSuppliersQuery({ enabled: needsSuppliers });
  const companiesQuery = useCompaniesQuery({ enabled: isAdminUser });

  const loading = customersQuery.isLoading || routesQuery.isLoading || tasksQuery.isLoading || 
    returnsQuery.isLoading || (needsSuppliers && suppliersQuery.isLoading) || (isAdminUser && companiesQuery.isLoading);

  // Invalidate all queries to refetch
  const syncData = useCallback(async () => {
    await queryClient.invalidateQueries();
  }, [queryClient]);

  // Supabase Realtime: auto-refresh data when changes happen in the database.
  // With auto reconnect on dropped connections + 60s heartbeat fallback refetch.
  useEffect(() => {
    if (!isReady || !user?.id || !session?.access_token) {
      logger.log('[RealtimeSync] Not ready, no user, or no session token, skipping realtime subscription');
      setRealtimeStatus('offline');
      return;
    }

    logger.log('[RealtimeSync] Setting up realtime subscriptions for user:', user.id);
    setRealtimeStatus('connecting');

    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let backoffMs = 1000;
    let cancelled = false;

    const fallbackRefetch = () => {
      // Vangnet: ook zonder werkende websocket binnen ~60s data ophalen.
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      const delay = Math.min(backoffMs, 30000);
      logger.log(`[RealtimeSync] Reconnect in ${delay}ms`);
      setRealtimeStatus(navigator.onLine ? 'reconnecting' : 'offline');
      reconnectTimer = setTimeout(() => {
        backoffMs = Math.min(backoffMs * 2, 30000);
        connect();
      }, delay);
    };

    const connect = () => {
      if (cancelled) return;

      // Clean up previous channel if any
      if (activeChannel) {
        try { supabase.removeChannel(activeChannel); } catch { /* noop */ }
        activeChannel = null;
      }

      supabase.realtime.setAuth(session.access_token);

      const channel = supabase
        .channel(`app-sync-${user.company_id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, (payload) => {
          logger.log('[RealtimeSync] Tasks changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'routes' }, (payload) => {
          logger.log('[RealtimeSync] Routes changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['routes'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, (payload) => {
          logger.log('[RealtimeSync] Customers changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['customers'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'suppliers' }, (payload) => {
          logger.log('[RealtimeSync] Suppliers changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['suppliers'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'route_customers' }, (payload) => {
          logger.log('[RealtimeSync] Route-customers changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['routes'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'route_suppliers' }, (payload) => {
          logger.log('[RealtimeSync] Route-suppliers changed:', payload.eventType);
          queryClient.invalidateQueries({ queryKey: ['routes'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
        })
        .subscribe((status, err) => {
          logger.log('[RealtimeSync] Channel status:', status, err ? `Error: ${err.message}` : '');
          if (status === 'SUBSCRIBED') {
            backoffMs = 1000;
            setRealtimeStatus('live');
            // Eenmalige sync direct na (re)connect zodat we niets gemist hebben.
            fallbackRefetch();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            scheduleReconnect();
          }
        });

      activeChannel = channel;
    };

    connect();

    // Heartbeat: elke 60s controleren of het kanaal nog leeft + altijd een refetch
    // als vangnet voor stille websocket-failures.
    heartbeatTimer = setInterval(() => {
      const state = activeChannel?.state;
      if (state !== 'joined') {
        logger.log('[RealtimeSync] Heartbeat: channel state =', state, '→ reconnect');
        scheduleReconnect();
      }
      fallbackRefetch();
    }, 60000);

    return () => {
      cancelled = true;
      logger.log('[RealtimeSync] Cleaning up channel + timers');
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (activeChannel) {
        try { supabase.removeChannel(activeChannel); } catch { /* noop */ }
      }
      setRealtimeStatus('offline');
    };
  }, [isReady, queryClient, session?.access_token, user?.id, user?.company_id]);

  // Keep realtime auth token in sync with session refreshes
  useEffect(() => {
    if (session?.access_token) {
      supabase.realtime.setAuth(session.access_token);
    }
  }, [session?.access_token]);

  useEffect(() => {
    if (!isReady || !user?.id) {
      return;
    }

    const refreshLiveData = async () => {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token ?? session?.access_token;

      if (accessToken) {
        supabase.realtime.setAuth(accessToken);
      }

      await syncData();
    };

    const handleWake = () => {
      void refreshLiveData();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        handleWake();
      }
    };

    window.addEventListener('focus', handleWake);
    window.addEventListener('online', handleWake);
    window.addEventListener('pageshow', handleWake);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('online', handleWake);
      window.removeEventListener('pageshow', handleWake);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isReady, session?.access_token, syncData, user?.id]);

  // Route-customer and route-supplier operations remain here (complex multi-table logic)
  const addCustomerToRoute = useCallback(async (routeId: string, customerId: string) => {
    try {
      const { data: { user: authUser }, error: userError } = await supabase.auth.getUser();
      if (userError || !authUser) throw new Error('Je moet ingelogd zijn om deze actie uit te voeren');

      // Call the SECURITY DEFINER RPC directly - it handles all auth checks and writes internally
      const { data: rpcResult, error: rpcError } = await supabase.rpc('add_customer_to_route_secure', {
        _route_id: routeId,
        _customer_id: customerId,
      });

      logger.log('RPC add_customer_to_route_secure result:', { rpcResult, rpcError });

      if (rpcError) {
        console.error('add_customer_to_route_secure failed:', JSON.stringify(rpcError));
        throw new Error(rpcError.message || 'Kon klant niet toevoegen aan route');
      }

      await new Promise(resolve => setTimeout(resolve, 300));
      await syncData();

      // Get company_id from RPC result for route optimization
      const companyId = typeof rpcResult === 'object' && rpcResult !== null ? (rpcResult as any).company_id : null;
      if (companyId) {
        setTimeout(async () => {
          await optimizeRouteAutomatically(routeId, companyId);
          await syncData();
        }, 800);
      }
    } catch (error: unknown) {
      console.error('Error adding customer to route:', error);
      toast({ title: 'Fout bij het toevoegen', description: getErrorMessage(error), variant: 'destructive' });
      throw error;
    }
  }, [syncData, toast]);

  const addSupplierToRoute = useCallback(async (routeId: string, supplierId: string) => {
    try {
      const { data: { user: authUser }, error: userError } = await supabase.auth.getUser();
      if (userError || !authUser) throw new Error('Je moet ingelogd zijn om deze actie uit te voeren');

      // Call the SECURITY DEFINER RPC directly - it handles all auth checks and writes internally
      const { data: rpcResult, error: rpcError } = await supabase.rpc('add_supplier_to_route_secure', {
        _route_id: routeId,
        _supplier_id: supplierId,
      });

      if (rpcError) {
        console.error('add_supplier_to_route_secure failed:', rpcError);
        throw new Error(rpcError.message || 'Kon leverancier niet toevoegen aan route');
      }

      await new Promise(resolve => setTimeout(resolve, 300));
      await syncData();
    } catch (error: unknown) {
      console.error('Error adding supplier to route:', error);
      toast({ title: 'Fout bij het toevoegen van leverancier', description: getErrorMessage(error), variant: 'destructive' });
      throw error;
    }
  }, [syncData, toast]);

  const getDepotAddress = useCallback(() => "Hoofdkantoor", []);

  return (
    <SupabaseDataContext.Provider value={{
      customers: customersQuery.customers,
      routes: routesQuery.routes,
      tasks: tasksQuery.tasks,
      returns: returnsQuery.returns,
      suppliers: suppliersQuery.suppliers,
      companies: companiesQuery.companies,
      loading,
      addCustomer: customersQuery.addCustomer,
      updateCustomer: customersQuery.updateCustomer,
      deleteCustomer: customersQuery.deleteCustomer,
      addRoute: routesQuery.addRoute,
      updateRoute: routesQuery.updateRoute,
      deleteRoute: routesQuery.deleteRoute,
      addTask: tasksQuery.addTask,
      updateTask: tasksQuery.updateTask,
      deleteTask: tasksQuery.deleteTask,
      addReturn: returnsQuery.addReturn,
      updateReturn: returnsQuery.updateReturn,
      deleteReturn: returnsQuery.deleteReturn,
      addSupplier: suppliersQuery.addSupplier,
      updateSupplier: suppliersQuery.updateSupplier,
      deleteSupplier: suppliersQuery.deleteSupplier,
      addCompany: companiesQuery.addCompany,
      updateCompany: companiesQuery.updateCompany,
      assignDriverToRoute: routesQuery.assignDriverToRoute,
      addCustomerToRoute,
      addSupplierToRoute,
      getDepotAddress,
      syncData,
    }}>
      {children}
    </SupabaseDataContext.Provider>
  );
};
