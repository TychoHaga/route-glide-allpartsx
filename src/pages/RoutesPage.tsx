import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useDriverRoutes } from '@/hooks/useDriverRoutes';
import { MobileHeader } from '@/components/mobile/MobileHeader';
import AppHeader from '@/components/AppHeader';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Users, Plus, Trash2, MoreVertical, Search, Clock, CheckCircle, Package, Package2, RefreshCcw, Star } from 'lucide-react';
import { Skeleton, RouteSkeleton } from '@/components/ui/skeleton-loader';
import { useFavorites } from '@/hooks/useFavorites';
import RouteView from '@/components/driver/RouteView';
import { ActiveTimeTracker } from '@/components/driver/ActiveTimeTracker';
import { AutoTimeTrackingIndicator } from '@/components/driver/AutoTimeTrackingIndicator';
import { SwipeableCard } from '@/components/mobile/SwipeableCard';
import { PullToRefresh } from '@/components/mobile/PullToRefresh';
import DailyDriverSelection from '@/components/driver/DailyDriverSelection';
import CustomerSearch from '@/components/driver/CustomerSearch';
import ReturnDashboard from '@/components/driver/ReturnDashboard';
import AddToRoute from '@/components/driver/AddToRoute';
import CompanyCallButton from '@/components/CompanyCallButton';
import { SyncStatus } from '@/components/offline/SyncStatus';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';
import { useOnboarding } from '@/hooks/useOnboarding';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { useSharedDrivers } from '@/hooks/useSharedDrivers';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';

const RoutesPage = () => {
  const { user } = useSimpleAuth();
  const isAdminLike = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'balie';
  const isDriverOnly = !isAdminLike && user?.roles?.includes('driver');
  const { routes: globalRoutes, tasks: globalTasks, customers, loading: globalLoading, syncData: globalSyncData } = useSupabaseData();
  const { routes: driverRoutes, tasks: driverTasks, loading: driverLoading, syncData: driverSyncData } = useDriverRoutes(user?.id);
  
  // Balie and admin users see all company routes; drivers see only assigned routes
  const routes = isDriverOnly ? driverRoutes : globalRoutes;
  const tasks = isDriverOnly ? driverTasks : globalTasks;
  const loading = isDriverOnly ? driverLoading : globalLoading;
  const syncData = isDriverOnly ? driverSyncData : globalSyncData;
  const { routeId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { triggerHapticFeedback } = useMobileFeatures();
  const { drivers: sharedDriversList } = useSharedDrivers();
  const { showOnboarding, completeOnboarding } = useOnboarding();
  const { toggleFavorite, isFavorite } = useFavorites();
  
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedRouteForDelete, setSelectedRouteForDelete] = useState<string | null>(null);
  const [newRouteName, setNewRouteName] = useState('');
  const [newRouteDescription, setNewRouteDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  
  // Driver dashboard states
  const [showDriverSelection, setShowDriverSelection] = useState(false);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showReturnDashboard, setShowReturnDashboard] = useState<string | null>(null);
  const [showAddCustomer, setShowAddCustomer] = useState<string | null>(null);

  // Route ordering state - MUST be before any return statements
  const [routeOrdering, setRouteOrdering] = useState<any[]>([]);

  // Auto-start location tracking
  useLocationTracking({
    routeId: undefined,
    updateInterval: 30000
  });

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

  useEffect(() => {
    checkDailyDriverAssignment();
  }, [user, sharedDriversList]);

  const checkDailyDriverAssignment = () => {
    if (!user) return;

    if (!user.roles?.includes('driver')) {
      setShowDriverSelection(false);
      return;
    }

    // Only show driver selection if shared accounts are configured
    if (sharedDriversList.length === 0) {
      setShowDriverSelection(false);
      return;
    }

    // Check localStorage - if driver is already selected, don't show selection
    const selectedDriverId =
      safeLocalStorage.getItem('selectedDriverId') ||
      safeSessionStorage.getItem('selectedDriverId');

    if (selectedDriverId) {
      setShowDriverSelection(false);
      return;
    }

    // No driver selected yet - show selection screen
    setShowDriverSelection(true);
  };

  // Filter and sort routes: early to late by scheduled_time
  // NOTE: must be defined before any conditional returns (React hooks rule)
  const userRoutes = React.useMemo(() => {
    const activeRoutes = routes.filter((route) => route.is_active);

    let sorted = activeRoutes;

    if (routeOrdering.length > 0) {
      const orderMap = new Map(routeOrdering.map((ro) => [ro.route_id, ro]));

      const routesWithTime: any[] = [];
      const routesWithoutTime: any[] = [];

      activeRoutes.forEach((route) => {
        const orderData = orderMap.get(route.id);
        if (orderData?.scheduled_time) {
          routesWithTime.push({ ...route, orderData });
        } else {
          routesWithoutTime.push({ ...route, orderData });
        }
      });

      routesWithTime.sort((a, b) => a.orderData.scheduled_time.localeCompare(b.orderData.scheduled_time));
      routesWithoutTime.sort((a, b) => (a.orderData?.sort_order ?? 999) - (b.orderData?.sort_order ?? 999));

      sorted = [...routesWithTime, ...routesWithoutTime];
    }

    // Favorites float to the top
    return sorted.sort((a, b) => {
      const aFav = isFavorite(a.id) ? 0 : 1;
      const bFav = isFavorite(b.id) ? 0 : 1;
      return aFav - bFav;
    });
  }, [routes, routeOrdering, isFavorite]);

  if (!user) {
    return null;
  }

  const handleCreateRoute = async () => {
    if (!newRouteName.trim()) {
      toast({
        title: "Fout",
        description: "Vul een route naam in",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);
    try {
      const { error } = await supabase
        .from('routes')
        .insert({
          company_id: user.company_id,
          name: newRouteName.trim(),
          description: newRouteDescription.trim() || null,
          is_active: true,
        });

      if (error) throw error;

      toast({
        title: "Route aangemaakt",
        description: "De route is succesvol aangemaakt",
      });

      setShowCreateDialog(false);
      setNewRouteName('');
      setNewRouteDescription('');
      await syncData();
    } catch (error: unknown) {
      console.error('Error creating route:', error);
      toast({
        title: "Fout",
        description: "Kon route niet aanmaken",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteRoute = async () => {
    if (!selectedRouteForDelete) return;

    try {
      const { error } = await supabase
        .from('routes')
        .update({ is_active: false })
        .eq('id', selectedRouteForDelete);

      if (error) throw error;

      toast({
        title: "Route verwijderd",
        description: "De route is succesvol verwijderd",
      });

      setShowDeleteDialog(false);
      setSelectedRouteForDelete(null);
      await syncData();
    } catch (error: unknown) {
      console.error('Error deleting route:', error);
      toast({
        title: "Fout",
        description: "Kon route niet verwijderen",
        variant: "destructive",
      });
    }
  };

  const handleCustomerSelect = (customer: any) => {
    const customerRoute = routes.find(route => 
      (route as any).customers?.some((c: any) => c.id === customer.id)
    );
    
    if (customerRoute) {
      navigate(`/routes/${customerRoute.id}`);
    }
    setShowCustomerSearch(false);
  };

  const getRouteStats = (routeId: string) => {
    const routeTasks = tasks.filter(t => t.route_id === routeId);
    const pending = routeTasks.filter(t => t.status === 'pending').length;
    const completed = routeTasks.filter(t => t.status === 'completed').length;
    return { pending, completed, total: routeTasks.length };
  };

  const getEstimatedTime = (routeId: string) => {
    const routeTasks = tasks.filter(t => t.route_id === routeId && t.status === 'pending');
    const estimatedMinutes = routeTasks.length * 8;
    return `± ${estimatedMinutes} min`;
  };

  // Show selected route view if routeId is in URL
  if (routeId) {
    return (
      <RouteView 
        routeId={routeId} 
        onBack={() => navigate('/routes')}
      />
    );
  }

  // Show driver selection if needed
  if (showDriverSelection) {
    return (
      <div className="min-h-screen bg-background dark:bg-background">
        <div className="px-4 pt-16 pb-4">
          <Button
            onClick={() => setShowDriverSelection(false)}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            ← Terug
          </Button>
          <h1 className="text-xl font-bold">Driver Selection</h1>
        </div>
        <DailyDriverSelection 
          onDriverSelected={() => setShowDriverSelection(false)}
        />
      </div>
    );
  }

  // Show customer search
  if (showCustomerSearch) {
    return (
      <div className="min-h-screen bg-background dark:bg-background">
        <div className="px-4 pt-16 pb-4">
          <Button
            onClick={() => setShowCustomerSearch(false)}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            ← Terug
          </Button>
          <h1 className="text-xl font-bold">Zoek Klant</h1>
        </div>
        <CustomerSearch 
          customers={customers}
          onCustomerSelect={handleCustomerSelect}
        />
      </div>
    );
  }

  // Show return dashboard
  if (showReturnDashboard) {
    return (
      <div className="min-h-screen bg-background dark:bg-background">
        <div className="px-4 pt-16 pb-4">
          <Button
            onClick={() => setShowReturnDashboard(null)}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            ← Terug
          </Button>
          <h1 className="text-xl font-bold">Retouren</h1>
        </div>
        <ReturnDashboard 
          routeId={showReturnDashboard} 
          onBack={() => setShowReturnDashboard(null)}
        />
      </div>
    );
  }

  // Show add customer/supplier
  if (showAddCustomer) {
    return (
      <div className="min-h-screen bg-background dark:bg-background">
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

  // userRoutes is defined above (must be before any conditional returns)

  // Loading state with skeleton
  if (loading) {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="mobile-container py-3 space-y-4 pt-16">
          <div className="flex gap-2 mb-2">
            <Skeleton className="h-11 flex-1 rounded-md" />
            <Skeleton className="h-11 flex-1 rounded-md" />
          </div>
          <RouteSkeleton count={4} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Desktop Header - visible on desktop only */}
      <div className="hidden md:block">
        <AppHeader onRefresh={syncData} />
      </div>
      
      
      <MobileHeader
        title="Mijn Routes" 
        rightElement={
          <div className="flex items-center gap-2">
            <SyncStatus />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-2 touch-manipulation active:scale-95"
                >
                  <MoreVertical className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setShowCreateDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Route aanmaken
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />
      
      <PullToRefresh onRefresh={async () => {
        await triggerHapticFeedback();
        await syncData();
      }}>
        <div className="mobile-container py-3 space-y-4">
          {/* Auto Time Tracking Indicator */}
          <AutoTimeTrackingIndicator />

          {/* Quick Actions */}
          <div className="flex gap-2 mb-2">
            <Button 
              onClick={async () => {
                await triggerHapticFeedback();
                navigate('/time');
              }} 
              variant="outline" 
              size="sm"
              className="flex-1 flex items-center justify-center gap-2 touch-manipulation active:scale-95 h-11 text-sm font-medium touch-target"
            >
              <Clock className="w-4 h-4" />
              <span>Tijd</span>
            </Button>
            <Button 
              onClick={async () => {
                await triggerHapticFeedback();
                setShowCustomerSearch(!showCustomerSearch);
              }} 
              variant="outline" 
              size="sm"
              className="flex-1 flex items-center justify-center gap-2 touch-manipulation active:scale-95 h-11 text-sm font-medium touch-target"
            >
              <Search className="w-4 h-4" />
              <span>Zoek</span>
            </Button>
          </div>

          {/* Routes Grid - Compact */}
          <div className="mobile-grid space-y-1.5">
            {userRoutes.map((route) => {
              const stats = getRouteStats(route.id);
              const routeOrder = routeOrdering.find(ro => ro.route_id === route.id);
              const scheduledTime = routeOrder?.scheduled_time;
              
              return (
                <Card
                  key={route.id}
                  className="touch-manipulation cursor-pointer hover:shadow-md border border-border/60 transition-all duration-200 hover:-translate-y-0.5 animate-fade-in"
                  style={{ animationDelay: `${userRoutes.indexOf(route) * 50}ms`, animationFillMode: 'both' }}
                  onClick={async () => {
                    await triggerHapticFeedback();
                    navigate(`/routes/${route.id}`);
                  }}
                >
                  <CardContent className="p-3">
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
                              
                              if (diffMinutes < -30) return 'bg-destructive/10 text-destructive border-destructive/30';
                              if (diffMinutes < 30) return 'bg-primary/10 text-primary border-primary/30';
                              if (diffMinutes < 120) return 'bg-accent text-accent-foreground border-border';
                              return 'bg-secondary text-secondary-foreground border-border';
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
                          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] px-1.5 py-0">
                            {stats.pending}
                          </Badge>
                        )}
                        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] px-1.5 py-0">
                          {stats.completed}/{stats.total}
                        </Badge>
                      </div>
                      
                      {/* Favorite star */}
                      <Button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await triggerHapticFeedback();
                          toggleFavorite(route.id);
                        }}
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                      >
                        <Star className={`w-3.5 h-3.5 ${isFavorite(route.id) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground'}`} />
                      </Button>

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
                      <div className="w-full bg-muted rounded-full h-1.5 mt-2 overflow-hidden">
                        <div 
                          className="bg-primary h-1.5 rounded-full transition-all duration-500 ease-out"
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
                  <p className="text-muted-foreground dark:text-muted-foreground text-lg">Geen routes beschikbaar</p>
                  <p className="text-muted-foreground dark:text-muted-foreground text-sm">Er zijn nog geen routes aangemaakt</p>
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

      {/* Create Route Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuwe route aanmaken</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="route-name">Route naam *</Label>
              <Input
                id="route-name"
                placeholder="Bijv. Route A"
                value={newRouteName}
                onChange={(e) => setNewRouteName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="route-description">Beschrijving</Label>
              <Textarea
                id="route-description"
                placeholder="Optionele beschrijving"
                value={newRouteDescription}
                onChange={(e) => setNewRouteDescription(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false);
                setNewRouteName('');
                setNewRouteDescription('');
              }}
            >
              Annuleren
            </Button>
            <Button onClick={handleCreateRoute} disabled={isCreating}>
              {isCreating ? 'Bezig...' : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Route Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Route verwijderen?</AlertDialogTitle>
            <AlertDialogDescription>
              Weet je zeker dat je deze route wilt verwijderen? De route wordt gedeactiveerd maar niet permanent verwijderd.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteRoute} className="bg-destructive hover:bg-destructive/90">
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Onboarding Modal for drivers */}
      <OnboardingModal
        open={showOnboarding}
        onComplete={completeOnboarding}
        userRole="driver"
      />
    </div>
  );
};

export default RoutesPage;