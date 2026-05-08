import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import AppHeader from './AppHeader';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { useDriverRoutes } from '@/hooks/useDriverRoutes';
import { SwipeableCard } from '@/components/mobile/SwipeableCard';
import { PullToRefresh } from '@/components/mobile/PullToRefresh';
import { Skeleton, RouteSkeleton } from '@/components/ui/skeleton-loader';
import CustomerSearch from './driver/CustomerSearch';
import ReturnDashboard from './driver/ReturnDashboard';
import AddToRoute from './driver/AddToRoute';
import CompanyCallButton from './CompanyCallButton';
import { CompactStatusBar } from './driver/CompactStatusBar';

import { RefreshCcw, Search, Package, Plus, Clock, CheckCircle, Package2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Customer } from '@/types/index';
import DriverInsights from './driver/DriverInsights';

interface DriverDashboardProps {
  viewAsDriverId?: string; // Optional: for admins to view as specific driver
}

const DriverDashboard: React.FC<DriverDashboardProps> = ({ viewAsDriverId }) => {
  const { user } = useSimpleAuth();
  const { customers } = useSupabaseData();
  const effectiveDriverId = viewAsDriverId || user?.id;
  const { routes, tasks, loading, syncData } = useDriverRoutes(effectiveDriverId);
  const { triggerHapticFeedback } = useMobileFeatures();
  const navigate = useNavigate();
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [allCompanyCustomers, setAllCompanyCustomers] = useState<Customer[]>([]);
  
  // Auto-start location tracking for drivers
  useLocationTracking({
    routeId: undefined,
    updateInterval: 30000 // Update every 30 seconds
  });
  
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showReturnDashboard, setShowReturnDashboard] = useState<string | null>(null);
  const [showAddCustomer, setShowAddCustomer] = useState<string | null>(null);

  // Simplified time estimation - no more heavy calculations
  const getEstimatedTime = (routeId: string) => {
    const routeTasks = tasks.filter(t => t.route_id === routeId && t.status === 'pending');
    const estimatedMinutes = routeTasks.length * 8; // 8min per task average
    return `± ${estimatedMinutes} min`;
  };


  // Load route ordering
  const [routeOrdering, setRouteOrdering] = useState<any[]>([]);
  
  useEffect(() => {
    const loadRouteOrdering = async () => {
      if (!user?.id) return;
      
      const { data } = await supabase
        .from('driver_route_order')
        .select('*')
        .eq('driver_id', user.id)
        .order('sort_order');
      
      if (data) {
        setRouteOrdering(data);
      }
    };
    
    loadRouteOrdering();
  }, [user?.id]);

  // Fetch all company customers when in admin mode
  useEffect(() => {
    const loadAllCustomers = async () => {
      if (viewAsDriverId && user?.company_id) {
        // Admin mode: fetch all company customers directly
        const { data, error } = await supabase
          .from('customers')
          .select('*')
          .eq('company_id', user.company_id)
          .eq('is_active', true)
          .order('name');
        
        if (!error && data) {
          setAllCompanyCustomers(data as Customer[]);
        }
      }
    };
    
    loadAllCustomers();
  }, [viewAsDriverId, user?.company_id]);

  // Sort routes automatically by scheduled time, then by custom order
  const userRoutes = React.useMemo(() => {
    const activeRoutes = routes.filter(route => route.is_active);
    
    if (routeOrdering.length === 0) {
      return activeRoutes;
    }
    
    // Create a map of route IDs to their order data
    const orderMap = new Map(routeOrdering.map(ro => [ro.route_id, ro]));
    
    // Split routes into: with time, without time
    const routesWithTime: any[] = [];
    const routesWithoutTime: any[] = [];
    
    activeRoutes.forEach(route => {
      const orderData = orderMap.get(route.id);
      if (orderData?.scheduled_time) {
        routesWithTime.push({ ...route, orderData });
      } else {
        routesWithoutTime.push({ ...route, orderData });
      }
    });
    
    // Sort routes with time by scheduled_time (earliest first)
    routesWithTime.sort((a, b) => {
      const timeA = a.orderData.scheduled_time;
      const timeB = b.orderData.scheduled_time;
      return timeA.localeCompare(timeB);
    });
    
    // Sort routes without time by sort_order
    routesWithoutTime.sort((a, b) => {
      const orderA = a.orderData?.sort_order ?? 999;
      const orderB = b.orderData?.sort_order ?? 999;
      return orderA - orderB;
    });
    
    return [...routesWithTime, ...routesWithoutTime];
  }, [routes, routeOrdering]);

  const getRouteStats = (routeId: string) => {
    const routeTasks = tasks.filter(t => t.route_id === routeId);
    const pending = routeTasks.filter(t => t.status === 'pending').length;
    const completed = routeTasks.filter(t => t.status === 'completed').length;
    return { pending, completed, total: routeTasks.length };
  };

  // Removed - now using simplified version above

  const handleCustomerSelect = (customer: any) => {
    // Zoek de route van deze klant via tasks
    const customerTask = tasks.find(task => task.customer_id === customer.id);
    
    if (customerTask) {
      if (viewAsDriverId) {
        // In admin view, show route within the component
        setSelectedRouteId(customerTask.route_id);
      } else {
        // In driver view, navigate to route page
        navigate(`/routes/${customerTask.route_id}`);
      }
    }
    setShowCustomerSearch(false);
  };

  // Determine which customer list to use based on admin mode
  const displayCustomers = viewAsDriverId ? allCompanyCustomers : customers;

  if (showCustomerSearch) {
    return (
      <div className="min-h-screen bg-background">
        <div className="px-4 pt-16 pb-4">
          <Button
            onClick={() => setShowCustomerSearch(false)}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            ← Terug
          </Button>
          <h1 className="text-xl font-bold mb-4">Zoek Klant</h1>
        </div>
        <CustomerSearch 
          customers={displayCustomers}
          onCustomerSelect={handleCustomerSelect}
        />
      </div>
    );
  }

  if (showReturnDashboard) {
    return (
      <div className="min-h-screen bg-background">
        <div className="px-4 pt-16 pb-4">
          <Button
            onClick={() => setShowReturnDashboard(null)}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            ← Terug
          </Button>
          <h1 className="text-xl font-bold mb-4">Retouren</h1>
        </div>
        <ReturnDashboard 
          routeId={showReturnDashboard} 
          onBack={() => setShowReturnDashboard(null)}
        />
      </div>
    );
  }


  if (showAddCustomer) {
    return (
      <div className="bg-background">
        <AddToRoute
          routeId={showAddCustomer}
          onClose={() => setShowAddCustomer(null)}
          onEntityAdded={() => {
            syncData();
            setShowAddCustomer(null);
          }}
        />
      </div>
    );
  }

  // Show route view in admin mode
  if (viewAsDriverId && selectedRouteId) {
    const RouteView = React.lazy(() => import('./driver/RouteView'));
    return (
      <React.Suspense fallback={<div className="p-4">Laden...</div>}>
        <RouteView 
          routeId={selectedRouteId} 
          onBack={() => setSelectedRouteId(null)} 
        />
      </React.Suspense>
    );
  }

  // Clean UI loading with skeleton
  if (loading) {
    return (
      <div className="bg-background pb-safe-area-inset-bottom">
        <div className="mobile-container pt-2 pb-2">
          <div className="flex items-center justify-between mb-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
        <div className="mobile-container py-3 space-y-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <div className="flex gap-1.5 mb-2">
            <Skeleton className="h-9 flex-1 rounded-md" />
            <Skeleton className="h-9 flex-1 rounded-md" />
          </div>
          <RouteSkeleton count={4} />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background pb-20">
      {/* Desktop Header - visible on desktop only */}
      <div className="hidden md:block">
        <AppHeader onRefresh={syncData} />
      </div>
      
      
      <div className="mobile-container pt-2 pb-2">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-base md:text-lg font-bold truncate">Mijn Routes</h1>
          <CompanyCallButton className="h-8 w-8 flex-shrink-0" size="sm" variant="ghost" />
        </div>
      </div>

      <PullToRefresh onRefresh={async () => {
        await triggerHapticFeedback();
        await syncData();
      }}>
        <div className="mobile-container py-3 space-y-4">
          {/* Driver Insights - progress ring & stats */}
          <DriverInsights tasks={tasks} routeCount={userRoutes.length} />

          {/* Compact Status Bar */}
          <CompactStatusBar />

          {/* Quick Actions */}
          <div className="flex gap-1.5 mb-2">
            <Button 
              onClick={async () => {
                await triggerHapticFeedback();
                navigate('/time');
              }} 
              variant="outline" 
              size="sm"
              className="flex-1 flex items-center justify-center gap-1.5 touch-manipulation active:scale-95 h-9 text-xs font-medium touch-target"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Tijd</span>
            </Button>
            <Button 
              onClick={async () => {
                await triggerHapticFeedback();
                setShowCustomerSearch(!showCustomerSearch);
              }} 
              variant="outline" 
              size="sm"
              className="flex-1 flex items-center justify-center gap-1.5 touch-manipulation active:scale-95 h-9 text-xs font-medium touch-target"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Zoek</span>
            </Button>
          </div>

          {showCustomerSearch && (
            <div className="mb-4">
              <CustomerSearch
                customers={displayCustomers}
                onCustomerSelect={handleCustomerSelect}
              />
            </div>
          )}

          {/* Routes Grid - Compact */}
          <div className="mobile-grid space-y-1.5">
            {userRoutes.map((route) => {
              const stats = getRouteStats(route.id);
              const routeOrder = routeOrdering.find(ro => ro.route_id === route.id);
              const scheduledTime = routeOrder?.scheduled_time;
              
              return (
                <Card
                  key={route.id}
                  className="touch-manipulation cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={async () => {
                    await triggerHapticFeedback();
                    if (viewAsDriverId) {
                      setSelectedRouteId(route.id);
                    } else {
                      navigate(`/routes/${route.id}`);
                    }
                  }}
                >
                  <CardContent className="p-2.5">
                    <div className="flex items-center gap-2">
                      {/* Time badge */}
                      {scheduledTime && (
                        <Badge 
                          variant="outline" 
                          className={`
                            text-[10px] px-1.5 py-0.5 font-medium flex items-center gap-0.5 flex-shrink-0
                            ${(() => {
                              const now = new Date();
                              const [hours, minutes] = scheduledTime.split(':').map(Number);
                              const scheduledDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
                              const diffMinutes = (scheduledDate.getTime() - now.getTime()) / 60000;
                              
                              if (diffMinutes < -30) return 'bg-red-50 text-red-700 border-red-300';
                              if (diffMinutes < 30) return 'bg-green-50 text-green-700 border-green-300';
                              if (diffMinutes < 120) return 'bg-orange-50 text-orange-700 border-orange-300';
                              return 'bg-blue-50 text-blue-700 border-blue-300';
                            })()}
                          `}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {scheduledTime}
                        </Badge>
                      )}
                      
                      {/* Route name */}
                      <span className="font-medium text-sm text-foreground truncate flex-1">{route.name}</span>
                      
                      {/* Stats */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {stats.pending > 0 && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0">
                            {stats.pending}
                          </Badge>
                        )}
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] px-1.5 py-0">
                          {stats.completed}/{stats.total}
                        </Badge>
                      </div>
                      
                      {/* Quick actions */}
                      <Button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await triggerHapticFeedback();
                          setShowAddCustomer(route.id);
                        }}
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await triggerHapticFeedback();
                          setShowReturnDashboard(route.id);
                        }}
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                      >
                        <Package className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    
                    {/* Progress bar - minimal */}
                    {stats.total > 0 && (
                      <div className="w-full bg-muted rounded-full h-1 mt-1.5">
                        <div 
                          className="bg-green-600 h-1 rounded-full transition-all duration-300"
                          style={{ width: `${(stats.completed / stats.total) * 100}%` }}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            
            {userRoutes.length === 0 && !loading && (
              <Card>
                <CardContent className="p-6 text-center">
                  <p className="text-muted-foreground text-lg">Geen routes beschikbaar</p>
                  <p className="text-muted-foreground/70 text-sm">Er zijn nog geen routes aangemaakt</p>
                  <Button 
                    onClick={async () => {
                      await triggerHapticFeedback();
                      await syncData();
                    }} 
                    variant="outline" 
                    className="mt-4 touch-manipulation active:scale-95"
                  >
                    <RefreshCcw className="w-4 h-4 mr-2" />
                    Data vernieuwen
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </PullToRefresh>
    </div>
  );
};

export default DriverDashboard;
