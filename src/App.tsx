
import React, { lazy, Suspense, useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import * as Sentry from '@sentry/react';
import { Toaster } from '@/components/ui/toaster';
import { SimpleAuthProvider } from '@/contexts/SimpleAuthContext';
import { SupabaseDataProvider } from '@/contexts/SupabaseDataContext';
import { NotificationProvider } from '@/components/notifications/NotificationProvider';
import { BottomNavigation } from '@/components/mobile/BottomNavigation';
import { AnimatedRoute } from '@/components/common/AnimatedRoute';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { Skeleton } from '@/components/ui/skeleton-loader';
import { UpdateNotificationDialog } from '@/components/UpdateNotificationDialog';
import SplashScreen from '@/components/SplashScreen';
import { MobileNavigationMenu } from '@/components/mobile/MobileNavigationMenu';
import Index from '@/pages/Index';
import ResetPassword from '@/components/ResetPassword';
import CustomerInvitationAcceptance from '@/components/CustomerInvitationAcceptance';
import './App.css';

// Lazy load heavy components for better initial load performance
const NotFound = lazy(() => import('@/pages/NotFound'));
const RoutesPage = lazy(() => import('@/pages/RoutesPage'));
const TimePage = lazy(() => import('@/pages/TimePage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const HelpPage = lazy(() => import('@/pages/HelpPage'));

// Loading fallback component with AllParts logo
const PageLoader = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
    <div className="relative">
      <div className="absolute inset-0 rounded-full border-2 border-primary/20 w-16 h-16" />
      <div className="animate-spin rounded-full h-16 w-16 border-2 border-transparent border-t-primary" />
      <img
        src="/assets/allparts-a-logo-v2.png"
        alt="AllParts"
        className="absolute inset-0 m-auto h-9 w-auto object-contain animate-pulse"
      />
    </div>
    <p className="text-sm text-muted-foreground">Laden...</p>
  </div>
);

// Route tracking component for Sentry breadcrumbs
const RouteTracker = () => {
  const location = useLocation();
  
  useEffect(() => {
    Sentry.addBreadcrumb({
      category: 'navigation',
      message: `Navigated to ${location.pathname}`,
      level: 'info',
      data: {
        pathname: location.pathname,
        search: location.search,
      },
    });
  }, [location]);
  
  return null;
};


function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !sessionStorage.getItem('allparts_splash_shown');
    } catch {
      return false;
    }
  });

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem('allparts_splash_shown', 'true');
    } catch {
      // ignore storage issues and still continue into the app
    }
    setShowSplash(false);
  }, []);

  useEffect(() => {
    if (!showSplash) return;

    const fallbackTimer = window.setTimeout(() => {
      setShowSplash(false);
    }, 2000);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, [showSplash]);

  return (
    <ErrorBoundary>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <SimpleAuthProvider>
        <SupabaseDataProvider>
          
          <NotificationProvider>
            <Router>
              <RouteTracker />
              <MobileNavigationMenu />
              <div className="min-h-screen bg-background dark:bg-background transition-colors md:ml-[280px] md:h-screen md:overflow-y-auto">
                <OfflineBanner />
                <Suspense fallback={<PageLoader />}>
                  <AnimatedRoute>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/routes" element={<RoutesPage />} />
                      <Route path="/routes/:routeId" element={<RoutesPage />} />
                      <Route path="/time" element={<TimePage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="/help" element={<HelpPage />} />
                      <Route path="/reset-password" element={<ResetPassword />} />
                      <Route path="/customer-invitation/:token" element={<CustomerInvitationAcceptance />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </AnimatedRoute>
                </Suspense>
                <BottomNavigation />
                <Toaster />
                <UpdateNotificationDialog />
              </div>
            </Router>
          </NotificationProvider>
        </SupabaseDataProvider>
      </SimpleAuthProvider>
    </ErrorBoundary>
  );
}

export default App;
