import React from 'react';
import { Button } from '@/components/ui/button';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { LogOut, RefreshCcw } from 'lucide-react';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';

interface AppHeaderProps {
  onRefresh?: () => void;
}

const AppHeader = ({ onRefresh }: AppHeaderProps) => {
  const { user, signOut } = useSimpleAuth();
  const { syncData } = useSupabaseData();

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else {
      syncData();
    }
  };

  return (
    <header className="bg-card shadow-sm border-b border-border/60 px-4 py-3 backdrop-blur-sm bg-card/95">
      <div className="flex items-center justify-between">
        {/* Logo en titel */}
        <div className="flex items-center space-x-3">
          <img 
            src="/assets/allparts-a-logo-v2.png" 
            alt="AllParts Logo" 
            className="h-10 w-auto object-contain"
          />
          <div>
            <h1 className="text-lg font-semibold text-foreground">AllParts Route</h1>
            {user && (
              <p className="text-sm text-muted-foreground">
                {user.name} ({user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : user.role === 'balie' ? 'Balie' : user.role === 'customer' ? 'Klant' : 'Chauffeur'})
              </p>
            )}
          </div>
        </div>

        {/* Acties */}
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="flex items-center space-x-1"
          >
            <RefreshCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Vernieuwen</span>
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            className="flex items-center space-x-1 text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Uitloggen</span>
          </Button>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;