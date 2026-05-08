import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { Clock, Save, ArrowUp, ArrowDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getErrorMessage } from '@/utils/logger';

interface RouteOrder {
  id?: string;
  route_id: string;
  route_name: string;
  sort_order: number;
  scheduled_time: string;
}

interface DriverRouteOrderProps {
  companyId?: string;
}

const DriverRouteOrder = ({ companyId }: DriverRouteOrderProps = {}) => {
  const { routes } = useSupabaseData();
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  
  const [drivers, setDrivers] = useState<any[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<string>('');
  const [routeOrders, setRouteOrders] = useState<RouteOrder[]>([]);
  const [loading, setLoading] = useState(false);

  // Use prop companyId if provided (for super admin), otherwise use user's company_id
  const effectiveCompanyId = companyId || user?.company_id;

  // Load drivers
  useEffect(() => {
    const loadDrivers = async () => {
      if (!effectiveCompanyId) return;
      
      const { data: driverRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'driver');
      
      const driverIds = driverRoles?.map(r => r.user_id) || [];
      
      if (driverIds.length === 0) {
        setDrivers([]);
        return;
      }
      
      const { data } = await supabase
        .from('profiles')
        .select('id, name, email')
        .eq('company_id', effectiveCompanyId)
        .in('id', driverIds)
        .eq('approved', true);
      
      setDrivers(data || []);
    };
    
    loadDrivers();
  }, [effectiveCompanyId]);

  // Load route orders when driver is selected
  useEffect(() => {
    if (selectedDriver) {
      loadRouteOrders();
    }
  }, [selectedDriver, routes]);

  const loadRouteOrders = async () => {
    if (!selectedDriver) return;
    
    setLoading(true);
    try {
      // Join with routes and filter to active routes of the current company
      let query: any = supabase
        .from('driver_route_order')
        .select('id, route_id, sort_order, scheduled_time, routes!inner(id,name,is_active,company_id)')
        .eq('driver_id', selectedDriver)
        .order('sort_order');

      if (effectiveCompanyId) {
        // Only include orders for routes in this company
        // @ts-ignore: related table filter supported at runtime
        query = query.eq('routes.company_id', effectiveCompanyId);
      }
      // Only include active routes
      // @ts-ignore: related table filter supported at runtime
      query = query.eq('routes.is_active', true);

      const { data, error } = await query;

      if (error) throw error;

      const existingRouteIds = (data as any[])?.map((d: any) => d.route_id) || [];
      const existingOrders = (data as any[])?.map((d: any) => ({
        id: d.id,
        route_id: d.route_id,
        route_name: d.routes?.name ?? 'Onbekende route',
        sort_order: d.sort_order,
        scheduled_time: d.scheduled_time || ''
      })) || [];

      const availableRoutes = routes
        .filter(r => !existingRouteIds.includes(r.id))
        .map((r, idx) => ({
          route_id: r.id,
          route_name: r.name,
          sort_order: (existingOrders.length || 0) + idx,
          scheduled_time: ''
        }));

      setRouteOrders([...existingOrders, ...availableRoutes]);
    } catch (error) {
      console.error('Error loading route orders:', error);
      toast({
        title: "Fout",
        description: "Kon route volgorde niet laden.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateTime = (routeId: string, time: string) => {
    setRouteOrders(prev => 
      prev.map(ro => 
        ro.route_id === routeId 
          ? { ...ro, scheduled_time: time }
          : ro
      )
    );
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    
    const newOrders = [...routeOrders];
    [newOrders[index - 1], newOrders[index]] = [newOrders[index], newOrders[index - 1]];
    
    // Update sort orders
    newOrders.forEach((order, idx) => {
      order.sort_order = idx;
    });
    
    setRouteOrders(newOrders);
  };

  const moveDown = (index: number) => {
    if (index === routeOrders.length - 1) return;
    
    const newOrders = [...routeOrders];
    [newOrders[index], newOrders[index + 1]] = [newOrders[index + 1], newOrders[index]];
    
    // Update sort orders
    newOrders.forEach((order, idx) => {
      order.sort_order = idx;
    });
    
    setRouteOrders(newOrders);
  };

  const handleSave = async () => {
    if (!selectedDriver || !effectiveCompanyId) return;

    setLoading(true);
    try {
      // Automatically sort by time before saving
      sortByTime();
      
      // Check if routes without time exist
      const routesWithoutTime = routeOrders.filter(ro => !ro.scheduled_time);
      if (routesWithoutTime.length > 0) {
        toast({
          title: "Waarschuwing",
          description: `${routesWithoutTime.length} route(s) hebben geen tijd ingesteld. Deze komen onderaan.`,
          variant: "default",
        });
      }

      // Delete existing orders for this driver
      const { error: deleteError } = await supabase
        .from('driver_route_order')
        .delete()
        .eq('driver_id', selectedDriver);

      if (deleteError) throw deleteError;

      // Insert new orders (already sorted)
      const ordersToInsert = routeOrders.map(ro => ({
        driver_id: selectedDriver,
        route_id: ro.route_id,
        company_id: effectiveCompanyId,
        sort_order: ro.sort_order,
        scheduled_time: ro.scheduled_time || null
      }));

      const { error: insertError } = await supabase
        .from('driver_route_order')
        .insert(ordersToInsert);

      if (insertError) throw insertError;

      toast({
        title: "Opgeslagen",
        description: "Route volgorde automatisch gesorteerd op tijd en opgeslagen.",
      });

      // Reload the data to confirm save
      await loadRouteOrders();
    } catch (error: unknown) {
      console.error('Error saving route orders:', error);
      toast({
        title: "Fout",
        description: getErrorMessage(error) || 'Kon route volgorde niet opslaan.',
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Sort by time when available
  const sortByTime = () => {
    const sorted = [...routeOrders].sort((a, b) => {
      if (!a.scheduled_time) return 1;
      if (!b.scheduled_time) return -1;
      return a.scheduled_time.localeCompare(b.scheduled_time);
    });
    
    sorted.forEach((order, idx) => {
      order.sort_order = idx;
    });
    
    setRouteOrders(sorted);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="w-5 h-5" />
            <span>Route Volgorde per Chauffeur</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="driver">Selecteer Chauffeur</Label>
            <Select value={selectedDriver} onValueChange={setSelectedDriver}>
              <SelectTrigger>
                <SelectValue placeholder="Kies een chauffeur" />
              </SelectTrigger>
              <SelectContent>
                {drivers.map((driver) => (
                  <SelectItem key={driver.id} value={driver.id}>
                    {driver.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedDriver && (
            <>
              <div className="flex gap-2">
                <Button 
                  onClick={sortByTime}
                  variant="outline"
                  size="sm"
                >
                  <Clock className="w-4 h-4 mr-2" />
                  Sorteer op Tijd
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={loading}
                  className="ml-auto"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Opslaan
                </Button>
              </div>

              <div className="space-y-2">
                {routeOrders.map((order, index) => (
                  <Card key={order.route_id} className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => moveUp(index)}
                          disabled={index === 0}
                          className="h-6 px-2"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => moveDown(index)}
                          disabled={index === routeOrders.length - 1}
                          className="h-6 px-2"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </Button>
                      </div>
                      
                      <div className="flex-1">
                        <p className="font-medium text-sm">{order.route_name}</p>
                        <p className="text-xs text-muted-foreground">Volgorde: {index + 1}</p>
                      </div>

                      <div className="w-32">
                        <Input
                          type="time"
                          value={order.scheduled_time}
                          onChange={(e) => updateTime(order.route_id, e.target.value)}
                          placeholder="Tijd"
                          className="text-sm"
                        />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DriverRouteOrder;
