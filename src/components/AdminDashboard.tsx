import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Users, Package, Route, CheckSquare, MapPin, Truck, UserCheck, Building, RotateCcw, MessageSquare, BarChart3, Bell, Car, Settings, Clock, Timer, LogOut, Mail, HelpCircle, Megaphone } from 'lucide-react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { isSuperAdmin, isBalie } from '@/types/auth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { safeLocalStorage } from '@/utils/browserStorage';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton-loader';

// Lazy load all admin sub-components for better initial load performance
const CustomerManagement = React.lazy(() => import('./admin/CustomerManagement'));
const RouteManagement = React.lazy(() => import('./admin/RouteManagement'));
const TaskManagement = React.lazy(() => import('./admin/TaskManagement'));
const UserManagement = React.lazy(() => import('./admin/UserManagement'));
const CompanyManagement = React.lazy(() => import('./admin/CompanyManagement'));
const SupplierManagement = React.lazy(() => import('./admin/SupplierManagement'));
const AdminDriverView = React.lazy(() => import('./admin/AdminDriverView'));
const ReturnsManagement = React.lazy(() => import('./admin/ReturnsManagement'));
const FeedbackManagement = React.lazy(() => import('./admin/FeedbackManagement'));
const FeedbackForm = React.lazy(() => import('./admin/FeedbackForm'));
const LiveDriverTracking = React.lazy(() => import('./admin/LiveDriverTracking').then(m => ({ default: m.LiveDriverTracking })));
const CompanyFeatureSettings = React.lazy(() => import('./admin/CompanyFeatureSettings').then(m => ({ default: m.CompanyFeatureSettings })));
const RouteAnalyticsDashboard = React.lazy(() => import('./analytics/RouteAnalyticsDashboard').then(m => ({ default: m.RouteAnalyticsDashboard })));
const RouteInsightsDashboard = React.lazy(() => import('./analytics/RouteInsightsDashboard').then(m => ({ default: m.RouteInsightsDashboard })));
const NotificationList = React.lazy(() => import('./notifications/NotificationList').then(m => ({ default: m.NotificationList })));
const NotificationSettings = React.lazy(() => import('./notifications/NotificationSettings').then(m => ({ default: m.NotificationSettings })));
const VehicleManagement = React.lazy(() => import('./admin/VehicleManagement').then(m => ({ default: m.VehicleManagement })));
const TimeTrackingSettings = React.lazy(() => import('./admin/TimeTrackingSettings'));
const TimeEntryManagement = React.lazy(() => import('./admin/TimeEntryManagement'));
const DriverAccessManagement = React.lazy(() => import('./admin/DriverAccessManagement'));
const CustomerInvitationManagement = React.lazy(() => import('./admin/CustomerInvitationManagement').then(m => ({ default: m.CustomerInvitationManagement })));
const SharedDriverManagement = React.lazy(() => import('./admin/SharedDriverManagement'));
const AdminKPIDashboard = React.lazy(() => import('./admin/AdminKPIDashboard'));
const AnnouncementManagement = React.lazy(() => import('./admin/AnnouncementManagement'));

const TabLoader = () => (
  <div className="space-y-4 p-4">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-64 w-full" />
    <Skeleton className="h-32 w-full" />
  </div>
);

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  badge?: string;
  subItems?: MenuItem[];
}

interface MenuGroup {
  id: string;
  label: string;
  items: MenuItem[];
}


const AdminDashboard = () => {
  const { user, signOut: logout } = useSimpleAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [customMenuItems, setCustomMenuItems] = useState<MenuItem[] | null>(null);

  // Icon mapping for dynamic menu loading
  const iconMap: Record<string, React.ComponentType<any>> = {
    Users, Package, Route, CheckSquare, MapPin, Truck, UserCheck, Building, 
    RotateCcw, MessageSquare, BarChart3, Bell, Car, Settings, Clock, Timer, 
    Mail, HelpCircle, Megaphone
  };

  // Menu groups

  const menuGroups: MenuGroup[] = [
    {
      id: 'operationeel',
      label: 'Operationeel',
      items: [
        { id: 'routes', label: 'Routes', icon: Route },
        { id: 'tasks', label: 'Taken', icon: CheckSquare },
        { id: 'returns', label: 'Retouren', icon: RotateCcw },
        { id: 'live-tracking', label: 'Live Tracking', icon: MapPin },
        { id: 'driver-view', label: 'Driver Weergave', icon: Truck },
      ],
    },
    {
      id: 'relaties',
      label: 'Relaties',
      items: [
        { id: 'customers', label: 'Klanten', icon: Users },
        { id: 'customer-invitations', label: 'Uitnodigingen', icon: Mail, badge: 'beta' },
        { id: 'suppliers', label: 'Leveranciers', icon: Package },
      ],
    },
    {
      id: 'tijd-voertuigen',
      label: 'Tijd & Voertuigen',
      items: [
        { id: 'time-settings', label: 'Tijd Instellingen', icon: Settings },
        { id: 'time-entries', label: 'Tijd Overzicht', icon: Timer },
        { id: 'vehicles', label: 'Voertuigen', icon: Car },
      ],
    },
    {
      id: 'inzichten',
      label: 'Inzichten',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3, badge: 'beta' },
        { id: 'route-insights', label: 'Route Insights', icon: BarChart3, badge: 'nieuw' },
        { id: 'feedback', label: 'Feedback', icon: MessageSquare },
        { id: 'notifications', label: 'Notificaties', icon: Bell },
        { id: 'announcements', label: 'Mededelingen', icon: Megaphone },
      ],
    },
    {
      id: 'instellingen',
      label: 'Instellingen',
      items: [
        { id: 'users', label: 'Gebruikers', icon: UserCheck },
        { id: 'driver-access', label: 'Chauffeur Toegang', icon: UserCheck },
        { id: 'shared-drivers', label: 'Gedeelde Accounts', icon: Users },
        { id: 'feature-settings', label: 'Functie Instellingen', icon: Settings },
      ],
    },
  ];

  // Balie users only see operational tabs + relaties (no time, vehicles, settings, users, analytics)
  const balieAllowedTabs = new Set([
    'dashboard', 'routes', 'tasks', 'live-tracking',
  ]);

  const isBalieUser = isBalie(user);

  const filteredMenuGroups = isBalieUser
    ? menuGroups
        .map(g => ({ ...g, items: g.items.filter(i => balieAllowedTabs.has(i.id)) }))
        .filter(g => g.items.length > 0)
    : menuGroups;

  // Flat list for compatibility with existing code (search, drag-and-drop, title lookup)
  const defaultMenuItems: MenuItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    ...filteredMenuGroups.flatMap(g => g.items),
  ];

  // Use custom or default menu items
  const menuItems = customMenuItems || defaultMenuItems;

  // Load navigation preferences
  useEffect(() => {
    if (user) {
      loadNavigationPreferences();
    }
  }, [user]);

  const loadNavigationPreferences = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('admin_navigation_preferences')
        .select('navigation_structure')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Error loading navigation preferences:', error);
        return;
      }

      if (data?.navigation_structure && Array.isArray(data.navigation_structure) && data.navigation_structure.length > 0) {
        const converted = convertToMenuItems(data.navigation_structure);
        setCustomMenuItems(converted);
      } else {
        setCustomMenuItems(null);
      }
    } catch (error) {
      console.error('Error loading navigation preferences:', error);
    }
  };

  const convertToMenuItems = (structure: any[]): MenuItem[] => {
    const defaultItemById = new Map(defaultMenuItems.map(item => [item.id, item]));
    const defaultSubIdsByParent = new Map(
      defaultMenuItems
        .filter(item => item.subItems?.length)
        .map(item => [item.id, new Set(item.subItems!.map(sub => sub.id))] as const)
    );

    const convertItem = (item: any): MenuItem => ({
      id: item.id,
      label: item.label,
      icon: iconMap[item.icon] || Users,
      subItems: Array.isArray(item.subItems)
        ? item.subItems.map((sub: any) => ({
            id: sub.id,
            label: sub.label,
            icon: iconMap[sub.icon] || Users,
          }))
        : undefined,
    });

    const rawSavedItems = structure.map(convertItem);

    // Keep first occurrence only for duplicate top-level IDs
    const seenTopLevel = new Set<string>();
    const uniqueTopLevel = rawSavedItems.filter((item) => {
      if (!item?.id || seenTopLevel.has(item.id)) return false;
      seenTopLevel.add(item.id);
      return true;
    });

    // Normalize groups: keep only valid subitems and auto-recover missing defaults
    const normalizedSavedItems = uniqueTopLevel.map((item) => {
      if (!item.subItems) return item;

      const defaultItem = defaultItemById.get(item.id);
      if (!defaultItem?.subItems?.length) {
        return { ...item, subItems: undefined };
      }

      const allowedSubIds = defaultSubIdsByParent.get(item.id)!;
      const savedSubById = new Map(
        item.subItems
          .filter((sub) => allowedSubIds.has(sub.id))
          .map((sub) => [sub.id, sub])
      );

      const recoveredSubItems = defaultItem.subItems.map((defaultSub) =>
        savedSubById.get(defaultSub.id) || defaultSub
      );

      return { ...item, subItems: recoveredSubItems };
    });

    // Build recovered ID set from valid top-level + valid subitems only
    const recoveredIds = new Set<string>(normalizedSavedItems.map((item) => item.id));
    normalizedSavedItems.forEach((item) => {
      item.subItems?.forEach((sub) => recoveredIds.add(sub.id));
    });

    // Recover missing default items (e.g. items that were incorrectly nested inside a group)
    const newItems = defaultMenuItems.filter(item => {
      if (recoveredIds.has(item.id)) return false;
      if (item.subItems?.every(sub => recoveredIds.has(sub.id))) return false;
      return true;
    });

    return [...normalizedSavedItems, ...newItems];
  };


  const getInitialActiveTab = () => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl) {
      return tabFromUrl;
    }
    
    const savedTab = safeLocalStorage.getItem('adminActiveTab');
    return savedTab || 'dashboard';
  };

  const [activeTab, setActiveTab] = useState(getInitialActiveTab);

  // Sync activeTab with URL searchParams changes (e.g., from mobile menu navigation)
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);


  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
    safeLocalStorage.setItem('adminActiveTab', tabId);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <AdminKPIDashboard onNavigate={handleTabChange} />;
      case 'customers':
        return <CustomerManagement />;
      case 'customer-invitations':
        return <CustomerInvitationManagement />;
      case 'suppliers':
        return <SupplierManagement />;
      case 'vehicles':
        return <VehicleManagement />;
      case 'routes':
        return <RouteManagement />;
      case 'tasks':
        return <TaskManagement />;
      case 'returns':
        return <ReturnsManagement />;
      case 'time-settings':
        return <TimeTrackingSettings companyId={user?.company_id} />;
      case 'time-entries':
        return <TimeEntryManagement companyId={user?.company_id} />;
      case 'driver-view':
        return <AdminDriverView />;
      case 'driver-access':
        return (
          <div className="space-y-4">
            <Card className="bg-warning/5 border-warning/30">
              <CardContent className="pt-6">
                <div className="flex items-start space-x-3">
                  <div className="text-2xl">⚠️</div>
                  <div>
                    <h3 className="font-semibold mb-1">Geavanceerde Functie</h3>
                    <p className="text-sm text-muted-foreground">
                      Deze functie is alleen bedoeld voor handmatige correcties. Normaal gesproken worden chauffeur-klant koppelingen <strong>automatisch</strong> gemaakt wanneer je:
                    </p>
                    <ul className="list-disc list-inside text-sm text-muted-foreground mt-2 space-y-1">
                      <li>Een klant aan een route toevoegt</li>
                      <li>Een chauffeur aan een route toewijst</li>
                      <li>Een dagelijkse chauffeur-toewijzing maakt</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
            <DriverAccessManagement companyId={user?.company_id} />
          </div>
        );
      case 'live-tracking':
        return <LiveDriverTracking />;
      case 'feedback':
        return (
          <div className="space-y-6">
            <FeedbackForm />
            {isSuperAdmin(user) && <FeedbackManagement />}
          </div>
        );
      case 'analytics':
        return <RouteAnalyticsDashboard />;
      case 'route-insights':
        return <RouteInsightsDashboard companyId={user?.company_id} />;
      case 'notifications':
        return (
          <div className="space-y-6">
            <NotificationSettings />
            <NotificationList />
          </div>
        );
      case 'users':
        return <UserManagement />;
      case 'feature-settings':
        return <CompanyFeatureSettings companyId={user?.company_id} />;
      case 'shared-drivers':
        return <SharedDriverManagement />;
      case 'announcements':
        return <AnnouncementManagement />;
      default:
        return <AdminKPIDashboard onNavigate={handleTabChange} />;
    }
  };


  return (
    <div className="min-h-screen flex flex-col w-full bg-background">
      

      {/* Top Bar */}
      <div className="border-b bg-background/95 backdrop-blur-md h-14 md:h-16 flex items-center justify-between px-4 md:px-6 flex-shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-2 md:gap-4">
          {/* Space for floating hamburger menu on mobile */}
          <div className="w-12 md:w-0 flex-shrink-0" />
          <h1 className="text-base md:text-xl font-semibold truncate max-w-[180px] md:max-w-none">
            {menuItems.find(item => item.id === activeTab)?.label || 
             menuItems.flatMap(i => i.subItems || []).find(s => s.id === activeTab)?.label || 
             'Dashboard'}
          </h1>
        </div>
        
        <Button variant="ghost" size="sm" onClick={logout} className="text-xs md:text-sm touch-manipulation">
          <LogOut className="h-4 w-4 md:mr-2" />
          <span className="hidden md:inline">Uitloggen</span>
        </Button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-3 md:p-6">
        <Suspense fallback={<TabLoader />}>
          {renderContent()}
        </Suspense>
      </div>
    </div>
  );
};

export default AdminDashboard;
