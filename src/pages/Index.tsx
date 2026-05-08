import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import LoginForm from '@/components/LoginForm';
import { SuperAdminDashboard } from '@/components/SuperAdminDashboard';
import AdminDashboard from '@/components/AdminDashboard';
import { CustomerPortal } from '@/components/CustomerPortal';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';
import { isSuperAdmin, hasRole, isCustomer, isBalie } from '@/types/auth';
import { useOnboarding } from '@/hooks/useOnboarding';

const DriverHomeDashboard = React.lazy(() => import('@/components/driver/DriverHomeDashboard'));


const Index = () => {
  const { user, loading: authLoading, rolesLoaded } = useSimpleAuth();
  const { loading: dataLoading } = useSupabaseData();
  const { showOnboarding, completeOnboarding, isLoading: onboardingLoading } = useOnboarding();
  const navigate = useNavigate();

  // Redirect admins, super_admins and balie to /admin?tab=dashboard
  useEffect(() => {
    if (!authLoading && rolesLoaded && user && (hasRole(user, 'admin') || isSuperAdmin(user) || isBalie(user))) {
      navigate('/admin?tab=dashboard', { replace: true });
    }
  }, [user, authLoading, rolesLoaded, navigate]);

  const getUserRoleForOnboarding = (): 'driver' | 'admin' => {
    if (!user) return 'driver';
    if (isSuperAdmin(user) || hasRole(user, 'admin')) return 'admin';
    return 'driver';
  };

  if (authLoading || onboardingLoading || (user && !rolesLoaded)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-4">
        <div className="relative">
          <div className="absolute inset-0 rounded-full border-2 border-primary/20 w-16 h-16" />
          <div className="animate-spin rounded-full h-16 w-16 border-2 border-transparent border-t-primary" />
          <img
            src="/assets/allparts-a-logo-v2.png"
            alt="AllParts"
            className="absolute inset-0 m-auto h-9 w-auto object-contain animate-pulse"
          />
        </div>
        <p className="text-sm text-muted-foreground animate-fade-in">Even laden...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginForm />;
  }

  if (isCustomer(user)) {
    return <CustomerPortal />;
  }

  const renderDashboard = () => {
    if (isSuperAdmin(user)) {
      return <SuperAdminDashboard />;
    }
    
    if (hasRole(user, 'admin')) {
      return <AdminDashboard />;
    }

    // Balie users are redirected to /admin via useEffect above

    return (
      <React.Suspense fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        </div>
      }>
        <DriverHomeDashboard />
      </React.Suspense>
    );
  };

  return (
    <>
      {renderDashboard()}
      
      <OnboardingModal
        open={showOnboarding}
        onComplete={completeOnboarding}
        userRole={getUserRoleForOnboarding()}
      />
    </>
  );
};

export default Index;
