import React, { useState, useEffect } from 'react';
import { Menu, X, LogOut, Settings, Route, Clock, Home, User, Users, Package, CheckSquare, MapPin, Truck, UserCheck, Building, RotateCcw, MessageSquare, BarChart3, Bell, Car, Timer, Building2, HelpCircle, Mail, Search, Megaphone } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { hasRole, isSuperAdmin, isAdminOrHigher, isBalie } from '@/types/auth';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  badge?: string;
  roles?: string[];
}

export const MobileNavigationMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, signOut } = useSimpleAuth();
  const { triggerHapticFeedback } = useMobileFeatures();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Hide navigation on password reset page
  const isResetPage = window.location.pathname === '/reset-password';


  // Load companies for super admin
  useEffect(() => {
    const loadCompanies = async () => {
      if (!user || !isSuperAdmin(user)) return;

      try {
        const { data, error } = await supabase
          .from('companies')
          .select('id, name, is_active')
          .order('name');

        if (error) throw error;
        setCompanies(data || []);

        // Get selected company from URL
        const urlCompany = searchParams.get('company');
        if (urlCompany) {
          setSelectedCompany(urlCompany);
        } else if (data && data.length > 0) {
          setSelectedCompany(data[0].id);
        }
      } catch (error) {
        console.error('Error loading companies:', error);
      }
    };

    loadCompanies();
  }, [user]);

  // Update selected company from URL changes
  useEffect(() => {
    const urlCompany = searchParams.get('company');
    if (urlCompany && urlCompany !== selectedCompany) {
      setSelectedCompany(urlCompany);
    }
  }, [searchParams]);

  const handleCompanyChange = (companyId: string) => {
    setSelectedCompany(companyId);
    const currentTab = searchParams.get('tab') || 'company-registrations';
    setSearchParams({ 
      tab: currentTab, 
      ...(companyId && { company: companyId }) 
    });
  };

  const handleMenuClick = async (action: () => void) => {
    await triggerHapticFeedback();
    action();
    setIsOpen(false);
  };

  // Guard rendering until authenticated (must be AFTER hooks)
  if (!user) return null;

  const isBalieUser = isBalie(user);
  const isAdminLike = isAdminOrHigher(user) || isBalieUser;

  const homePath = isSuperAdmin(user)
    ? '/admin?tab=company-registrations'
    : isAdminLike
      ? '/admin?tab=dashboard'
      : '/';

  interface MenuGroup {
    id: string;
    label: string;
    items: MenuItem[];
  }

  const defaultAdminGroups: MenuGroup[] = [
    {
      id: 'operationeel',
      label: 'Operationeel',
      items: [
        { id: 'routes', label: 'Routes', icon: Route, action: () => navigate('/admin?tab=routes') },
        { id: 'tasks', label: 'Taken', icon: CheckSquare, action: () => navigate('/admin?tab=tasks') },
        { id: 'returns', label: 'Retouren', icon: RotateCcw, action: () => navigate('/admin?tab=returns') },
        { id: 'live-tracking', label: 'Live Tracking', icon: MapPin, action: () => navigate('/admin?tab=live-tracking') },
        { id: 'driver-view', label: 'Driver Weergave', icon: Truck, action: () => navigate('/admin?tab=driver-view') },
      ],
    },
    {
      id: 'relaties',
      label: 'Relaties',
      items: [
        { id: 'customers', label: 'Klanten', icon: Users, action: () => navigate('/admin?tab=customers') },
        { id: 'customer-invitations', label: 'Uitnodigingen', icon: Mail, action: () => navigate('/admin?tab=customer-invitations'), badge: 'beta' },
        { id: 'suppliers', label: 'Leveranciers', icon: Package, action: () => navigate('/admin?tab=suppliers') },
      ],
    },
    {
      id: 'tijd-voertuigen',
      label: 'Tijd & Voertuigen',
      items: [
        { id: 'time-settings', label: 'Tijd Instellingen', icon: Settings, action: () => navigate('/admin?tab=time-settings') },
        { id: 'time-entries', label: 'Tijd Overzicht', icon: Timer, action: () => navigate('/admin?tab=time-entries') },
        { id: 'vehicles', label: 'Voertuigen', icon: Car, action: () => navigate('/admin?tab=vehicles') },
      ],
    },
    {
      id: 'inzichten',
      label: 'Inzichten',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3, action: () => navigate('/admin?tab=analytics'), badge: 'beta' },
        { id: 'feedback', label: 'Feedback', icon: MessageSquare, action: () => navigate('/admin?tab=feedback') },
        { id: 'announcements', label: 'Mededelingen', icon: Megaphone, action: () => navigate('/admin?tab=announcements') },
        { id: 'notifications', label: 'Notificaties', icon: Bell, action: () => navigate('/admin?tab=notifications') },
      ],
    },
    {
      id: 'instellingen',
      label: 'Instellingen',
      items: [
        { id: 'users', label: 'Gebruikers', icon: UserCheck, action: () => navigate('/admin?tab=users') },
        { id: 'driver-access', label: 'Chauffeur Toegang', icon: UserCheck, action: () => navigate('/admin?tab=driver-access') },
        { id: 'shared-drivers', label: 'Gedeelde Accounts', icon: Users, action: () => navigate('/admin?tab=shared-drivers') },
        { id: 'feature-settings', label: 'Functie Instellingen', icon: Settings, action: () => navigate('/admin?tab=feature-settings') },
      ],
    },
  ];

  // Super admin ONLY items - keep labels aligned with desktop menu
  const superAdminOnlyItems: MenuItem[] = [
    { id: 'company-registrations', label: 'Bedrijfsaanmeldingen', icon: Building2, action: () => navigate('/admin?tab=company-registrations') },
    { id: 'companies', label: 'Bedrijven', icon: Building, action: () => navigate('/admin?tab=companies') },
    { id: 'bulk-email', label: 'Bulk E-mail', icon: Mail, action: () => navigate('/admin?tab=bulk-email') },
  ];

  // Filter function for search
  const filterBySearch = (items: MenuItem[]) => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase();
    return items.filter(item => item.label.toLowerCase().includes(query));
  };

  const balieAllowedTabs = new Set([
    'dashboard', 'routes', 'tasks', 'live-tracking',
  ]);

  const filteredAdminGroups = defaultAdminGroups
    .map((group) => ({
      ...group,
      items: filterBySearch(
        isBalieUser ? group.items.filter(i => balieAllowedTabs.has(i.id)) : group.items
      ),
    }))
    .filter((group) => group.items.length > 0);
  const filteredSuperAdminItems = filterBySearch(superAdminOnlyItems);

  const handleLogout = async () => {
    try {
      await triggerHapticFeedback();
      setIsOpen(false);
      await signOut();
    } catch (error) {
      console.error('Logout error:', error);
      setIsOpen(false);
    }
  };

  const handleSwitchDriver = () => {
    safeLocalStorage.removeItem('selectedDriverId');
    safeLocalStorage.removeItem('selectedDriverName');
    safeLocalStorage.removeItem('selectedDriverTimestamp');
    safeSessionStorage.removeItem('selectedDriverId');
    safeSessionStorage.removeItem('selectedDriverName');
    safeSessionStorage.removeItem('selectedDriverTimestamp');
    setIsOpen(false);
    navigate('/routes');
    window.location.reload();
  };

  if (isResetPage) return null;

  return (
    <>
      {/* Professional Hamburger Button with blur + shadow */}
      <button
        onClick={() => {
          triggerHapticFeedback();
          setIsOpen(true);
        }}
        className="fixed left-3 top-[calc(env(safe-area-inset-top)+0.5rem)] z-50 min-w-[48px] min-h-[48px] flex items-center justify-center touch-manipulation rounded-xl border border-border/50 bg-background/95 shadow-lg backdrop-blur-md transition-all duration-200 hover:bg-accent active:scale-95 md:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-6 w-6 text-foreground" />
      </button>

      {/* Overlay with fade animation */}
      <div 
        className={cn(
          "fixed inset-0 bg-black/60 backdrop-blur-sm z-50 touch-manipulation transition-opacity duration-300 md:hidden",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsOpen(false)}
      />

      {/* Slide Menu with improved animation */}
      <div className={cn(
        "fixed top-0 left-0 h-full w-[280px] max-w-[85vw] bg-background border-r border-border/50 shadow-2xl z-50 transition-transform duration-300 ease-out",
        isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        "md:shadow-none md:max-w-none"
      )}>
        <div className="flex flex-col h-full">
          {/* Header with better spacing */}
          <div className="border-b border-border/50">
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm truncate">{user.email}</p>
                  <p className="text-xs text-muted-foreground capitalize">{user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : user.role === 'balie' ? 'Balie' : user.role === 'customer' ? 'Klant' : 'Chauffeur'}</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-muted transition-colors touch-manipulation active:scale-95 md:hidden"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Company Selector for Super Admin */}
            {isSuperAdmin(user) && companies.length > 0 && (
              <div className="px-4 pb-4">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
                  Bedrijf
                </label>
                <Select value={selectedCompany} onValueChange={handleCompanyChange}>
                  <SelectTrigger className="w-full h-11">
                    <SelectValue placeholder="Selecteer bedrijf" />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map((company: any) => (
                      <SelectItem key={company.id} value={company.id} className="min-h-[44px]">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{company.name}</span>
                          {!company.is_active && (
                            <Badge variant="secondary" className="text-[10px] ml-1">Inactief</Badge>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Menu Items with improved touch targets */}
          <nav className="flex-1 px-3 py-4 overflow-y-auto">
            {/* Search Bar */}
            {isAdminLike && (
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Zoek menu..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-11"
                />
              </div>
            )}

            {/* Common Items */}
            <div className="mb-6">
              <div className="space-y-1">
                <button
                  onClick={() => handleMenuClick(() => navigate(homePath))}
                  className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98]"
                >
                  <Home className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <span className="font-medium text-sm">Dashboard</span>
                </button>
                <button
                  onClick={() => handleMenuClick(() => navigate('/help'))}
                  className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98]"
                >
                  <HelpCircle className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <span className="font-medium text-sm">Help</span>
                </button>
              </div>
            </div>

            {/* Driver Items */}
            {hasRole(user, 'driver') && (
              <div className="mb-6">
                <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 px-3">Chauffeur</h3>
                <div className="space-y-1">
                  <button
                    onClick={() => handleMenuClick(() => navigate('/routes'))}
                    className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98]"
                  >
                    <Route className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium text-sm">Routes</span>
                  </button>
                  <button
                    onClick={() => handleMenuClick(() => navigate('/time'))}
                    className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98]"
                  >
                    <Clock className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium text-sm">Tijdregistratie</span>
                  </button>
                  <button
                    onClick={handleSwitchDriver}
                    className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-all touch-manipulation active:scale-[0.98] border border-dashed border-muted-foreground/20"
                  >
                    <Users className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    <span className="font-medium text-sm">Wissel chauffeur</span>
                  </button>
                </div>
              </div>
            )}

            {/* Super Admin Only Items */}
            {isSuperAdmin(user) && filteredSuperAdminItems.length > 0 && (
              <div className="mb-6">
                <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 px-3">Super Admin</h3>
                <div className="space-y-0.5">
                  {filteredSuperAdminItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleMenuClick(item.action)}
                        className="w-full flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98] text-left"
                      >
                        <Icon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                        <span className="font-medium text-sm truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Admin Items - Grouped */}
            {isAdminLike && filteredAdminGroups.map((group) => {
              return (
                <div key={group.id} className="mb-4">
                  <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5 px-3">{group.label}</h3>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleMenuClick(item.action)}
                          className="w-full flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-xl hover:bg-muted/50 transition-all touch-manipulation active:scale-[0.98] text-left"
                        >
                          <Icon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                          <span className="font-medium text-sm truncate flex-1">{item.label}</span>
                          {item.badge && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 flex-shrink-0">
                              {item.badge}
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Footer with Theme Toggle and Logout */}
          <div className="p-3 border-t border-border/50 space-y-2 bg-muted/30">
            <div className="flex items-center justify-between min-h-[48px] px-3 py-2 rounded-xl bg-background">
              <span className="font-medium text-sm">Thema</span>
              <ThemeToggle />
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 min-h-[48px] px-3 py-2.5 rounded-xl hover:bg-destructive/10 text-destructive transition-all touch-manipulation active:scale-[0.98]"
            >
              <LogOut className="h-5 w-5 flex-shrink-0" />
              <span className="font-medium text-sm">Uitloggen</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};