import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Building, LogOut } from 'lucide-react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { isSuperAdmin } from '@/types/auth';
import CustomerManagement from './admin/CustomerManagement';
import RouteManagement from './admin/RouteManagement';
import TaskManagement from './admin/TaskManagement';
import UserManagement from './admin/UserManagement';
import CompanyManagement from './admin/CompanyManagement';
import SupplierManagement from './admin/SupplierManagement';
import AdminDriverView from './admin/AdminDriverView';
import ReturnsManagement from './admin/ReturnsManagement';
import FeedbackManagement from './admin/FeedbackManagement';
import { LiveDriverTracking } from './admin/LiveDriverTracking';
import { RouteAnalyticsDashboard } from './analytics/RouteAnalyticsDashboard';
import { NotificationList } from './notifications/NotificationList';
import { NotificationSettings } from './notifications/NotificationSettings';
import { VehicleManagement } from './admin/VehicleManagement';
import TimeTrackingSettings from './admin/TimeTrackingSettings';
import TimeEntryManagement from './admin/TimeEntryManagement';
import { CompanyFeatureSettings } from './admin/CompanyFeatureSettings';
import { CompanyRegistrationManagement } from './admin/CompanyRegistrationManagement';
import DriverAccessManagement from './admin/DriverAccessManagement';
import { CustomerInvitationManagement } from './admin/CustomerInvitationManagement';
import { BulkEmailSender } from './admin/BulkEmailSender';

const menuItems = [
  { id: 'company-registrations', label: 'Bedrijfsaanmeldingen' },
  { id: 'companies', label: 'Bedrijven' },
  { id: 'bulk-email', label: 'Bulk E-mail' },
  { id: 'customers', label: 'Klanten' },
  { id: 'customer-invitations', label: 'Uitnodigingen' },
  { id: 'suppliers', label: 'Leveranciers' },
  { id: 'vehicles', label: 'Voertuigen' },
  { id: 'routes', label: 'Routes' },
  { id: 'driver-access', label: 'Chauffeur Toegang' },
  { id: 'tasks', label: 'Taken' },
  { id: 'returns', label: 'Retouren' },
  { id: 'time-settings', label: 'Tijd Instellingen' },
  { id: 'time-entries', label: 'Tijd Overzicht' },
  { id: 'driver-view', label: 'Driver Weergave' },
  { id: 'live-tracking', label: 'Live Tracking' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'notifications', label: 'Notificaties' },
  { id: 'users', label: 'Gebruikers' },
  { id: 'feature-settings', label: 'Functie Instellingen' },
] as const;

const companyRequiredTabs = new Set([
  'customers',
  'suppliers',
  'vehicles',
  'routes',
  'driver-access',
  'tasks',
  'returns',
  'time-settings',
  'time-entries',
  'feature-settings',
]);

export const SuperAdminDashboard = () => {
  const { user, signOut: logout } = useSimpleAuth();
  const [searchParams] = useSearchParams();
  const [selectedCompany, setSelectedCompany] = useState(() => searchParams.get('company') ?? '');
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'company-registrations');

  useEffect(() => {
    const nextTab = searchParams.get('tab') || 'company-registrations';
    const nextCompany = searchParams.get('company');

    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
    }

    if (nextCompany && nextCompany !== selectedCompany) {
      setSelectedCompany(nextCompany);
    }
  }, [activeTab, searchParams, selectedCompany]);

  useEffect(() => {
    if (searchParams.get('company') || selectedCompany) return;

    let isCancelled = false;

    const fetchDefaultCompany = async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('id')
        .order('name')
        .limit(1);

      if (!isCancelled && !error && data?.[0]?.id) {
        setSelectedCompany(data[0].id);
      }
    };

    void fetchDefaultCompany();

    return () => {
      isCancelled = true;
    };
  }, [searchParams, selectedCompany]);

  const activeLabel = useMemo(
    () => menuItems.find((item) => item.id === activeTab)?.label || 'Super Admin Dashboard',
    [activeTab]
  );

  const renderContent = () => {
    if (companyRequiredTabs.has(activeTab) && !selectedCompany) {
      return (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <Building className="h-12 w-12 text-muted-foreground mx-auto" />
              <h3 className="text-lg font-semibold">Selecteer een bedrijf</h3>
              <p className="text-muted-foreground">Kies een bedrijf via het menu om deze sectie te beheren.</p>
            </div>
          </CardContent>
        </Card>
      );
    }

    switch (activeTab) {
      case 'company-registrations':
        return <CompanyRegistrationManagement />;
      case 'companies':
        return <CompanyManagement />;
      case 'bulk-email':
        return <BulkEmailSender />;
      case 'customers':
        return <CustomerManagement companyId={selectedCompany} />;
      case 'customer-invitations':
        return <CustomerInvitationManagement />;
      case 'suppliers':
        return <SupplierManagement companyId={selectedCompany} />;
      case 'vehicles':
        return <VehicleManagement companyId={selectedCompany} />;
      case 'routes':
        return <RouteManagement companyId={selectedCompany} />;
      case 'driver-access':
        return <DriverAccessManagement companyId={selectedCompany} />;
      case 'tasks':
        return <TaskManagement companyId={selectedCompany} />;
      case 'returns':
        return <ReturnsManagement companyId={selectedCompany} />;
      case 'time-settings':
        return <TimeTrackingSettings key={selectedCompany} companyId={selectedCompany} />;
      case 'time-entries':
        return <TimeEntryManagement key={selectedCompany} companyId={selectedCompany} />;
      case 'driver-view':
        return <AdminDriverView />;
      case 'live-tracking':
        return <LiveDriverTracking />;
      case 'feedback':
        return <FeedbackManagement />;
      case 'analytics':
        return <RouteAnalyticsDashboard />;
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
        return <CompanyFeatureSettings key={selectedCompany} companyId={selectedCompany} />;
      default:
        return <CompanyRegistrationManagement />;
    }
  };

  if (!isSuperAdmin(user)) {
    return (
      <div className="min-h-screen bg-background">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Building className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold">Geen toegang</h3>
            <p className="text-muted-foreground">Je hebt geen toegang tot deze pagina.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col w-full bg-background">
      <div className="border-b bg-background/95 backdrop-blur-md sticky top-0 z-30">
        <div className="h-14 md:h-16 flex items-center justify-between px-4 md:px-6 gap-3">
          <div className="flex items-center gap-2 md:gap-4 min-w-0">
            <div className="w-10 flex-shrink-0" />
            <h1 className="text-base md:text-xl font-semibold truncate">{activeLabel}</h1>
          </div>

          <Button variant="ghost" size="sm" onClick={logout} className="text-xs md:text-sm touch-manipulation">
            <LogOut className="h-4 w-4 md:mr-2" />
            <span className="hidden md:inline">Uitloggen</span>
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 md:p-6">
        {renderContent()}
      </div>
    </div>
  );
};
