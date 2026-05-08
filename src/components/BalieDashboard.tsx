import React, { useState, useEffect } from 'react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Route, MapPin, Plus, CheckCircle, Clock, Eye, Search, Truck, StickyNote, Image } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import AppHeader from '@/components/AppHeader';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getErrorMessage } from '@/utils/logger';
import { useSignedPhotoUrls } from '@/hooks/useSignedPhotoUrls';

const LiveDriverTracking = React.lazy(() => import('@/components/admin/LiveDriverTracking').then(m => ({ default: m.LiveDriverTracking })));

interface RouteWithTasks {
  id: string;
  name: string;
  description: string | null;
  assigned_driver_id: string | null;
  driver_name?: string;
  tasks: TaskItem[];
}

interface TaskItem {
  id: string;
  status: string;
  notes: string | null;
  customer_name?: string;
  supplier_name?: string;
  completed_at: string | null;
  photo_urls?: string[];
  signature_url?: string | null;
  failure_reason?: string | null;
  is_note?: boolean;
}

interface CustomerOption {
  id: string;
  name: string;
  customer_number: string;
  address: string;
}

interface SupplierOption {
  id: string;
  name: string;
  address: string;
}

const BalieDashboard = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [routes, setRoutes] = useState<RouteWithTasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('routes');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [addingToRoute, setAddingToRoute] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [addSearch, setAddSearch] = useState('');
  const [addType, setAddType] = useState<'customer' | 'supplier'>('customer');

  useEffect(() => {
    if (user?.company_id) {
      loadRoutes();
      loadCustomersAndSuppliers();
    }
  }, [user?.company_id]);

  const loadRoutes = async () => {
    if (!user?.company_id) return;
    setLoading(true);
    try {
      const { data: routesData, error: routesError } = await supabase
        .from('routes')
        .select('id, name, description, assigned_driver_id')
        .eq('company_id', user.company_id)
        .eq('is_active', true);

      if (routesError) throw routesError;

      const routesWithTasks: RouteWithTasks[] = [];

      for (const route of routesData || []) {
        const { data: tasks } = await supabase
          .from('tasks')
          .select('id, status, notes, customer_id, supplier_id, completed_at, photo_urls, signature_url, failure_reason, is_note')
          .eq('route_id', route.id);

        let driverName = '';
        if (route.assigned_driver_id) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', route.assigned_driver_id)
            .single();
          driverName = profile?.name || '';
        }

        const enrichedTasks: TaskItem[] = [];
        for (const task of tasks || []) {
          let customerName = '';
          let supplierName = '';
          if ((task as any).customer_id) {
            const { data: cust } = await supabase
              .from('customers')
              .select('name')
              .eq('id', (task as any).customer_id)
              .single();
            customerName = cust?.name || '';
          }
          if ((task as any).supplier_id) {
            const { data: sup } = await supabase
              .from('suppliers')
              .select('name')
              .eq('id', (task as any).supplier_id)
              .single();
            supplierName = sup?.name || '';
          }
          enrichedTasks.push({
            ...task,
            customer_name: customerName,
            supplier_name: supplierName,
          });
        }

        routesWithTasks.push({
          ...route,
          driver_name: driverName,
          tasks: enrichedTasks,
        });
      }

      setRoutes(routesWithTasks);
    } catch (err) {
      console.error('Error loading routes:', err);
      toast({ title: 'Fout bij laden routes', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const loadCustomersAndSuppliers = async () => {
    if (!user?.company_id) return;
    const { data: custs } = await supabase
      .from('customers')
      .select('id, name, customer_number, address')
      .eq('company_id', user.company_id)
      .eq('is_active', true)
      .order('name');
    setCustomers(custs || []);

    const { data: sups } = await supabase
      .from('suppliers')
      .select('id, name, address')
      .eq('company_id', user.company_id)
      .eq('is_active', true)
      .order('name');
    setSuppliers(sups || []);
  };

  const handleAddToRoute = async (routeId: string, entityId: string, type: 'customer' | 'supplier') => {
    try {
      const rpcName = type === 'customer' ? 'add_customer_to_route_secure' : 'add_supplier_to_route_secure';
      const params = type === 'customer'
        ? { _route_id: routeId, _customer_id: entityId }
        : { _route_id: routeId, _supplier_id: entityId };

      const { error } = await supabase.rpc(rpcName, params);
      if (error) throw error;

      toast({ title: `${type === 'customer' ? 'Klant' : 'Leverancier'} toegevoegd aan route` });
      setAddingToRoute(null);
      setAddSearch('');
      loadRoutes();
    } catch (err: unknown) {
      toast({ title: 'Fout', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  const photoRefs = React.useMemo(() => {
    const list: string[] = [];
    if (selectedTask?.photo_urls?.length) list.push(...selectedTask.photo_urls);
    if (selectedTask?.signature_url) list.push(selectedTask.signature_url);
    return list;
  }, [selectedTask]);
  const { signed: signedPhotos } = useSignedPhotoUrls(photoRefs);

  const completedTasks = routes.flatMap(r =>
    r.tasks.filter(t => t.status === 'completed').map(t => ({ ...t, route_name: r.name }))
  );

  const filteredRoutes = routes.filter(r =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.driver_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAddItems = addType === 'customer'
    ? customers.filter(c => c.name.toLowerCase().includes(addSearch.toLowerCase()) || c.customer_number.includes(addSearch))
    : suppliers.filter(s => s.name.toLowerCase().includes(addSearch.toLowerCase()));

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <div className="container mx-auto p-4 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Balie Dashboard</h1>
          <p className="text-muted-foreground">Routes beheren, taken bekijken en items toevoegen</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="routes" className="flex items-center gap-1">
              <Route className="h-4 w-4" />
              Routes
            </TabsTrigger>
            <TabsTrigger value="tracking" className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              Live Tracking
            </TabsTrigger>
            <TabsTrigger value="completed" className="flex items-center gap-1">
              <CheckCircle className="h-4 w-4" />
              Voltooid
            </TabsTrigger>
          </TabsList>

          <TabsContent value="routes" className="space-y-4 mt-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Zoek routes..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button variant="outline" onClick={loadRoutes} size="icon">
                <Clock className="h-4 w-4" />
              </Button>
            </div>

            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : filteredRoutes.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  Geen routes gevonden
                </CardContent>
              </Card>
            ) : (
              filteredRoutes.map(route => (
                <Card key={route.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Truck className="h-5 w-5 text-primary" />
                        {route.name}
                      </CardTitle>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAddingToRoute(route.id)}
                        className="flex items-center gap-1"
                      >
                        <Plus className="h-4 w-4" />
                        Toevoegen
                      </Button>
                    </div>
                    {route.driver_name && (
                      <p className="text-sm text-muted-foreground">Chauffeur: {route.driver_name}</p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {route.tasks.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Geen taken</p>
                      ) : (
                        route.tasks.map(task => (
                          <div
                            key={task.id}
                            className="flex items-center justify-between p-2 rounded-lg border bg-card hover:bg-accent/50 cursor-pointer transition-colors"
                            onClick={() => task.status === 'completed' ? setSelectedTask(task) : null}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {task.is_note ? (
                                <StickyNote className="h-4 w-4 text-amber-500 shrink-0" />
                              ) : task.status === 'completed' ? (
                                <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                              ) : (
                                <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                              )}
                              <span className="text-sm truncate">
                                {task.customer_name || task.supplier_name || task.notes || 'Taak'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={task.status === 'completed' ? 'default' : 'secondary'} className="text-xs">
                                {task.status === 'completed' ? 'Voltooid' : 'Open'}
                              </Badge>
                              {task.status === 'completed' && task.photo_urls?.length ? (
                                <Image className="h-4 w-4 text-muted-foreground" />
                              ) : null}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="tracking" className="mt-4">
            <React.Suspense fallback={
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            }>
              <LiveDriverTracking />
            </React.Suspense>
          </TabsContent>

          <TabsContent value="completed" className="space-y-4 mt-4">
            <h3 className="text-lg font-semibold">Voltooide Taken</h3>
            {completedTasks.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  Geen voltooide taken gevonden
                </CardContent>
              </Card>
            ) : (
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {completedTasks.map(task => (
                    <Card
                      key={task.id}
                      className="cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => setSelectedTask(task)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium text-sm">
                              {task.customer_name || task.supplier_name || 'Taak'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Route: {(task as any).route_name} • {task.completed_at ? new Date(task.completed_at).toLocaleString('nl-NL') : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            {task.photo_urls?.length ? <Image className="h-4 w-4 text-muted-foreground" /> : null}
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Task detail dialog */}
      <Dialog open={!!selectedTask} onOpenChange={() => setSelectedTask(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedTask?.customer_name || selectedTask?.supplier_name || 'Taak details'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedTask?.notes && (
              <div>
                <p className="text-sm font-medium mb-1">Notities</p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedTask.notes}</p>
              </div>
            )}
            {selectedTask?.completed_at && (
              <div>
                <p className="text-sm font-medium mb-1">Voltooid op</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(selectedTask.completed_at).toLocaleString('nl-NL')}
                </p>
              </div>
            )}
            {selectedTask?.failure_reason && (
              <div>
                <p className="text-sm font-medium mb-1 text-destructive">Reden niet afgeleverd</p>
                <p className="text-sm text-muted-foreground">{selectedTask.failure_reason}</p>
              </div>
            )}
            {selectedTask?.photo_urls && selectedTask.photo_urls.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">Foto's ({selectedTask.photo_urls.length})</p>
                <div className="grid grid-cols-2 gap-2">
                  {selectedTask.photo_urls.map((url, i) => (
                    <img
                      key={i}
                      src={signedPhotos[url] || ''}
                      alt={`Foto ${i + 1}`}
                      className="w-full h-32 object-cover rounded-lg border"
                    />
                  ))}
                </div>
              </div>
            )}
            {selectedTask?.signature_url && (
              <div>
                <p className="text-sm font-medium mb-2">Handtekening</p>
                <img
                  src={signedPhotos[selectedTask.signature_url] || ''}
                  alt="Handtekening"
                  className="w-full h-24 object-contain border rounded-lg bg-white"
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add to route dialog */}
      <Dialog open={!!addingToRoute} onOpenChange={() => { setAddingToRoute(null); setAddSearch(''); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Toevoegen aan route</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={addType === 'customer' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAddType('customer')}
              >
                Klant
              </Button>
              <Button
                variant={addType === 'supplier' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setAddType('supplier')}
              >
                Leverancier
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={`Zoek ${addType === 'customer' ? 'klant' : 'leverancier'}...`}
                value={addSearch}
                onChange={e => setAddSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <ScrollArea className="h-[300px]">
              <div className="space-y-1">
                {filteredAddItems.map(item => (
                  <Button
                    key={item.id}
                    variant="ghost"
                    className="w-full justify-start text-left h-auto py-2"
                    onClick={() => addingToRoute && handleAddToRoute(addingToRoute, item.id, addType)}
                  >
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {'customer_number' in item ? `#${(item as CustomerOption).customer_number} • ` : ''}
                        {item.address}
                      </p>
                    </div>
                  </Button>
                ))}
                {filteredAddItems.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">Geen resultaten</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BalieDashboard;
