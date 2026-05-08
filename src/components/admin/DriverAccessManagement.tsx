import React, { useState, useEffect } from 'react';
import { getErrorMessage } from '@/utils/logger';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { User, Route, Users, ChevronDown, ChevronUp, Plus, Trash2, Search } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';

interface DriverAccess {
  driverId: string;
  driverName: string;
  driverEmail: string;
  assignedRoutes: string[];
  accessibleCustomers: string[];
}

interface CustomerAccess {
  id: string;
  customer_id: string;
  driver_id: string;
}

interface DriverAccessManagementProps {
  companyId?: string;
}

const DriverAccessManagement = ({ companyId }: DriverAccessManagementProps) => {
  const { user } = useSimpleAuth();
  const { routes, customers } = useSupabaseData();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [driverAccess, setDriverAccess] = useState<DriverAccess[]>([]);
  const [expandedDrivers, setExpandedDrivers] = useState<Set<string>>(new Set());
  const [customerAccessData, setCustomerAccessData] = useState<CustomerAccess[]>([]);
  const [routeCustomers, setRouteCustomers] = useState<Map<string, string[]>>(new Map());
  const [loading, setLoading] = useState(false);
  const [drivers, setDrivers] = useState<any[]>([]);

  // Load drivers from profiles
  useEffect(() => {
    loadDrivers();
  }, [user]);

  const loadDrivers = async () => {
    try {
      // Determine effective company ID: use prop, fallback to user's company
      const effectiveCompanyId = companyId || user?.company_id;
      
      let query = supabase
        .from('profiles')
        .select('*')
        .eq('approved', true);
      
      if (effectiveCompanyId) {
        query = query.eq('company_id', effectiveCompanyId);
      }
      
      const { data: profiles, error: profilesError } = await query;

      if (profilesError) throw profilesError;

      // Get user roles to determine which users are drivers
      const { data: userRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      // Filter only drivers
      const driverProfiles = profiles?.filter(profile => {
        const hasDriverRole = userRoles?.some(
          ur => ur.user_id === profile.id && ur.role === 'driver'
        );
        return hasDriverRole;
      }) || [];

      setDrivers(driverProfiles);
    } catch (error) {
      console.error('Error loading drivers:', error);
      toast({
        title: 'Fout bij laden',
        description: 'Kon chauffeurs niet laden',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (drivers.length > 0) {
      loadDriverAccess();
      loadRouteCustomers();
    }
  }, [drivers, routes, customers]);

  const loadRouteCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from('route_customers')
        .select('route_id, customer_id');

      if (error) throw error;

      const map = new Map<string, string[]>();
      data?.forEach(rc => {
        if (!map.has(rc.route_id)) {
          map.set(rc.route_id, []);
        }
        map.get(rc.route_id)?.push(rc.customer_id);
      });

      setRouteCustomers(map);
    } catch (error) {
      console.error('Error loading route customers:', error);
    }
  };

  const loadDriverAccess = async () => {
    try {
      const { data: accessData, error } = await supabase
        .from('driver_customer_access')
        .select('*');

      if (error) throw error;

      setCustomerAccessData(accessData || []);

      const driverAccessMap = drivers.map(driver => {
        const assignedRoutes = routes
          .filter(r => r.assigned_driver_id === driver.id)
          .map(r => r.id);

        const accessibleCustomers = (accessData || [])
          .filter(ca => ca.driver_id === driver.id)
          .map(ca => ca.customer_id);

        return {
          driverId: driver.id,
          driverName: driver.name,
          driverEmail: driver.email,
          assignedRoutes,
          accessibleCustomers,
        };
      });

      setDriverAccess(driverAccessMap);
    } catch (error) {
      console.error('Error loading driver access:', error);
      toast({
        title: 'Fout bij laden',
        description: 'Kon toegangsgegevens niet laden',
        variant: 'destructive',
      });
    }
  };

  const toggleDriver = (driverId: string) => {
    const newExpanded = new Set(expandedDrivers);
    if (newExpanded.has(driverId)) {
      newExpanded.delete(driverId);
    } else {
      newExpanded.add(driverId);
    }
    setExpandedDrivers(newExpanded);
  };

  const toggleRouteAssignment = async (driverId: string, routeId: string, isAssigned: boolean) => {
    setLoading(true);
    try {
      if (isAssigned) {
        // Unassign route
        await supabase
          .from('routes')
          .update({ assigned_driver_id: null })
          .eq('id', routeId);
      } else {
        // Assign route
        await supabase
          .from('routes')
          .update({ assigned_driver_id: driverId })
          .eq('id', routeId);
      }

      toast({
        title: 'Route toegewezen',
        description: isAssigned ? 'Route toewijzing verwijderd' : 'Route toegewezen aan chauffeur',
      });

      await loadDriverAccess();
    } catch (error) {
      console.error('Error toggling route:', error);
      toast({
        title: 'Fout',
        description: 'Kon route toewijzing niet wijzigen',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleCustomerAccess = async (driverId: string, customerId: string, hasAccess: boolean) => {
    setLoading(true);
    try {
      if (hasAccess) {
        // Remove access
        await supabase
          .from('driver_customer_access')
          .delete()
          .eq('driver_id', driverId)
          .eq('customer_id', customerId);
      } else {
        // Grant access - use driver's company_id
        const driver = drivers.find(d => d.id === driverId);
        const driverCompanyId = driver?.company_id || companyId || user?.company_id;
        
        if (!driverCompanyId) {
          throw new Error('Geen company_id beschikbaar');
        }
        
        await supabase
          .from('driver_customer_access')
          .insert({
            driver_id: driverId,
            customer_id: customerId,
            company_id: driverCompanyId,
            granted_by: user?.id,
          });
      }

      await loadDriverAccess();

      toast({
        title: 'Klant toegang gewijzigd',
        description: hasAccess ? 'Toegang ingetrokken' : 'Toegang verleend',
      });
    } catch (error: unknown) {
      console.error('Error toggling customer access:', error);
      const errMsg = getErrorMessage(error);
      const isRLSError = errMsg.includes('PGRST301') || errMsg.includes('row-level security');
      toast({
        title: 'Fout',
        description: isRLSError 
          ? 'Je hebt geen rechten om deze actie uit te voeren. Controleer je rol of selecteer het juiste bedrijf.'
          : 'Kon klant toegang niet wijzigen',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const grantAllCustomersAccess = async (driverId: string) => {
    setLoading(true);
    try {
      const driver = drivers.find(d => d.id === driverId);
      const driverCompanyId = driver?.company_id || companyId || user?.company_id;
      
      if (!driverCompanyId) {
        throw new Error('Geen company_id beschikbaar');
      }

      const existingAccess = customerAccessData
        .filter(ca => ca.driver_id === driverId)
        .map(ca => ca.customer_id);

      // Filter customers by effective company
      const effectiveCompanyId = companyId || user?.company_id;
      const relevantCustomers = effectiveCompanyId 
        ? customers.filter(c => c.company_id === effectiveCompanyId)
        : customers;

      const customersToAdd = relevantCustomers
        .filter(c => !existingAccess.includes(c.id))
        .map(c => ({
          driver_id: driverId,
          customer_id: c.id,
          company_id: driverCompanyId,
          granted_by: user?.id,
        }));

      if (customersToAdd.length === 0) {
        toast({
          title: 'Geen wijzigingen',
          description: 'Chauffeur heeft al toegang tot alle klanten',
        });
        return;
      }

      await supabase
        .from('driver_customer_access')
        .insert(customersToAdd);

      await loadDriverAccess();

      toast({
        title: 'Alle klanten toegevoegd',
        description: `${customersToAdd.length} klanten toegevoegd`,
      });
    } catch (error: unknown) {
      console.error('Error granting all customers:', error);
      const errMsg = getErrorMessage(error);
      const isRLSError = errMsg.includes('PGRST301') || errMsg.includes('row-level security');
      toast({
        title: 'Fout',
        description: isRLSError
          ? 'Je hebt geen rechten om deze actie uit te voeren. Controleer je rol of selecteer het juiste bedrijf.'
          : 'Kon niet alle klanten toevoegen',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const grantRouteCustomersAccess = async (driverId: string, routeId: string) => {
    setLoading(true);
    try {
      const driver = drivers.find(d => d.id === driverId);
      const driverCompanyId = driver?.company_id || companyId || user?.company_id;
      
      if (!driverCompanyId) {
        throw new Error('Geen company_id beschikbaar');
      }

      const routeCustomerIds = routeCustomers.get(routeId) || [];
      
      const existingAccess = customerAccessData
        .filter(ca => ca.driver_id === driverId)
        .map(ca => ca.customer_id);

      const customersToAdd = routeCustomerIds
        .filter(customerId => !existingAccess.includes(customerId))
        .map(customerId => ({
          driver_id: driverId,
          customer_id: customerId,
          company_id: driverCompanyId,
          granted_by: user?.id,
        }));

      if (customersToAdd.length === 0) {
        toast({
          title: 'Geen wijzigingen',
          description: 'Chauffeur heeft al toegang tot alle klanten van deze route',
        });
        return;
      }

      await supabase
        .from('driver_customer_access')
        .insert(customersToAdd);

      await loadDriverAccess();

      toast({
        title: 'Route klanten toegevoegd',
        description: `${customersToAdd.length} klanten toegevoegd`,
      });
    } catch (error: unknown) {
      console.error('Error granting route customers:', error);
      const errMsg = getErrorMessage(error);
      const isRLSError = errMsg.includes('PGRST301') || errMsg.includes('row-level security');
      toast({
        title: 'Fout',
        description: isRLSError
          ? 'Je hebt geen rechten om deze actie uit te voeren. Controleer je rol of selecteer het juiste bedrijf.'
          : 'Kon route klanten niet toevoegen',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const removeAllCustomerAccess = async (driverId: string) => {
    setLoading(true);
    try {
      await supabase
        .from('driver_customer_access')
        .delete()
        .eq('driver_id', driverId);

      await loadDriverAccess();

      toast({
        title: 'Alle toegang verwijderd',
        description: 'Alle klant toegangen zijn verwijderd',
      });
    } catch (error) {
      console.error('Error removing all access:', error);
      toast({
        title: 'Fout',
        description: 'Kon toegang niet verwijderen',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Filter data based on effective company
  const effectiveCompanyId = companyId || user?.company_id;
  const filteredRoutes = effectiveCompanyId 
    ? routes.filter(r => r.company_id === effectiveCompanyId)
    : routes;
  const filteredCustomers = effectiveCompanyId
    ? customers.filter(c => c.company_id === effectiveCompanyId)
    : customers;

  const filteredDriverAccess = driverAccess.filter(da =>
    da.driverName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    da.driverEmail.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Chauffeur Toegangsbeheer
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Zoek chauffeur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <ScrollArea className="h-[600px] pr-4">
            <div className="space-y-4">
              {filteredDriverAccess.map((access) => {
                const isExpanded = expandedDrivers.has(access.driverId);
                const driverRoutes = filteredRoutes.filter(r => access.assignedRoutes.includes(r.id));

                return (
                  <Card key={access.driverId} className="border-2">
                    <Collapsible open={isExpanded} onOpenChange={() => toggleDriver(access.driverId)}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
                              <User className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <div className="font-semibold">{access.driverName}</div>
                              <div className="text-sm text-muted-foreground">{access.driverEmail}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="flex items-center gap-1">
                              <Route className="w-3 h-3" />
                              {access.assignedRoutes.length}
                            </Badge>
                            <Badge variant="secondary" className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {access.accessibleCustomers.length}
                            </Badge>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm">
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                        </div>
                      </CardHeader>

                      <CollapsibleContent>
                        <CardContent className="space-y-6">
                          {/* Routes Section */}
                          <div>
                            <h4 className="font-semibold mb-3 flex items-center gap-2">
                              <Route className="w-4 h-4" />
                              Routes
                            </h4>
                            <div className="space-y-2">
                              {filteredRoutes.map(route => {
                                const isAssigned = access.assignedRoutes.includes(route.id);
                                return (
                                  <div key={route.id} className="flex items-center justify-between p-2 rounded-md hover:bg-accent">
                                    <div className="flex items-center gap-2">
                                      <Checkbox
                                        checked={isAssigned}
                                        onCheckedChange={() => toggleRouteAssignment(access.driverId, route.id, isAssigned)}
                                        disabled={loading}
                                      />
                                      <span className="text-sm">{route.name}</span>
                                    </div>
                                    {isAssigned && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => grantRouteCustomersAccess(access.driverId, route.id)}
                                        disabled={loading}
                                      >
                                        <Plus className="w-3 h-3 mr-1" />
                                        Klanten van route
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Customers Section */}
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="font-semibold flex items-center gap-2">
                                <Users className="w-4 h-4" />
                                Klanten ({access.accessibleCustomers.length}/{filteredCustomers.length})
                              </h4>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => grantAllCustomersAccess(access.driverId)}
                                  disabled={loading}
                                >
                                  <Plus className="w-3 h-3 mr-1" />
                                  Alle klanten
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      disabled={loading || access.accessibleCustomers.length === 0}
                                    >
                                      <Trash2 className="w-3 h-3 mr-1" />
                                      Alles verwijderen
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Alle toegang verwijderen?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Dit verwijdert toegang tot alle {access.accessibleCustomers.length} klanten voor deze chauffeur.
                                        Deze actie kan niet ongedaan worden gemaakt.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Annuleren</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => removeAllCustomerAccess(access.driverId)}>
                                        Verwijderen
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </div>
                            <ScrollArea className="h-[300px]">
                              <div className="space-y-2 pr-4">
                                {customers.map(customer => {
                                  const hasAccess = access.accessibleCustomers.includes(customer.id);
                                  const customerRoutes = driverRoutes.filter(r => 
                                    routeCustomers.get(r.id)?.includes(customer.id)
                                  );

                                  return (
                                    <div key={customer.id} className="flex items-center justify-between p-2 rounded-md hover:bg-accent">
                                      <div className="flex items-center gap-2 flex-1">
                                        <Checkbox
                                          checked={hasAccess}
                                          onCheckedChange={() => toggleCustomerAccess(access.driverId, customer.id, hasAccess)}
                                          disabled={loading}
                                        />
                                        <div className="flex-1">
                                          <div className="text-sm font-medium">{customer.name}</div>
                                          <div className="text-xs text-muted-foreground">{customer.customer_number}</div>
                                        </div>
                                      </div>
                                      {customerRoutes.length > 0 && (
                                        <div className="flex gap-1">
                                          {customerRoutes.map(r => (
                                            <Badge key={r.id} variant="outline" className="text-xs">
                                              {r.name}
                                            </Badge>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </ScrollArea>
                          </div>
                        </CardContent>
                      </CollapsibleContent>
                    </Collapsible>
                  </Card>
                );
              })}

              {filteredDriverAccess.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <User className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Geen chauffeurs gevonden</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};

export default DriverAccessManagement;
