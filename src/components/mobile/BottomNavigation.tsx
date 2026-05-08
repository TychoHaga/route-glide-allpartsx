import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Route, Clock, Home } from 'lucide-react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { cn } from '@/lib/utils';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
}

const navItems: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    icon: Home,
    path: '/',
  },
  {
    id: 'routes',
    label: 'Routes',
    icon: Route,
    path: '/routes',
  },
  {
    id: 'time',
    label: 'Tijd',
    icon: Clock,
    path: '/time',
  },
];

export const BottomNavigation = () => {
  const { user } = useSimpleAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { triggerHapticFeedback, isNativeApp } = useMobileFeatures();

  // Hide on reset-password page
  if (location.pathname === '/reset-password') return null;

  // Only show bottom navigation for drivers on mobile
  if (!user || !user.roles?.includes('driver')) return null;

  // Don't show if user is also admin (admins use sidebar)
  if (user.roles?.includes('admin') || user.roles?.includes('super_admin')) return null;

  const handleNavClick = async (path: string) => {
    await triggerHapticFeedback();
    navigate(path);
  };

  return (
    <div
      className={cn(
        "fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-border z-50",
        isNativeApp && "pb-safe-area-inset-bottom"
      )}
    >
      <div className="relative flex items-center justify-around py-1.5 px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.path === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(item.path);

          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.path)}
              className={cn(
                "relative flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all duration-200 min-w-[64px]",
                "active:scale-95 touch-manipulation touch-target",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground active:bg-muted"
              )}
            >
              {isActive && (
                <span className="absolute inset-0 bg-primary/10 rounded-xl animate-scale-in" />
              )}
              <Icon className={cn("relative z-10 h-5 w-5 mb-0.5 transition-colors duration-200", isActive && "text-primary")} />
              <span className={cn(
                "relative z-10 text-[11px] font-medium leading-tight transition-colors duration-200",
                isActive ? "text-primary" : "text-muted-foreground"
              )}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
