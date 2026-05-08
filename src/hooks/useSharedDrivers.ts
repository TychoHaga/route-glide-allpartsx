import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';

export interface SharedDriver {
  id: string;
  account_id: string;
  company_id: string;
  driver_name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DriverOption {
  id: string;
  name: string;
  isAccountDefault: boolean;
}

export const useSharedDrivers = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [drivers, setDrivers] = useState<SharedDriver[]>([]);
  const [selectedDriverName, setSelectedDriverName] = useState<string | null>(null);

  // Get all driver options: account name + custom names
  const getDriverOptions = useCallback((): DriverOption[] => {
    const options: DriverOption[] = [];
    
    // Add account name as default option
    if (user?.name) {
      options.push({
        id: 'account-default',
        name: user.name,
        isAccountDefault: true
      });
    }
    
    // Add custom names from shared_account_drivers
    drivers.forEach(driver => {
      options.push({
        id: driver.id,
        name: driver.driver_name,
        isAccountDefault: false
      });
    });
    
    return options;
  }, [user?.name, drivers]);

  // Load drivers for the current user's account
  const loadDrivers = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('shared_account_drivers')
        .select('*')
        .eq('account_id', user.id)
        .eq('is_active', true)
        .order('driver_name');

      if (error) throw error;

      setDrivers(data || []);
    } catch (error) {
      console.error('Error loading shared drivers:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // Add a new driver name
  const addDriver = useCallback(async (driverName: string) => {
    if (!user?.id || !user?.company_id) return false;

    try {
      const { error } = await supabase
        .from('shared_account_drivers')
        .insert({
          account_id: user.id,
          company_id: user.company_id,
          driver_name: driverName.trim(),
          is_active: true
        });

      if (error) throw error;

      toast({
        title: 'Chauffeur toegevoegd',
        description: `${driverName} is toegevoegd aan de lijst`,
      });

      await loadDrivers();
      return true;
    } catch (error) {
      console.error('Error adding driver:', error);
      toast({
        title: 'Fout',
        description: 'Kon chauffeur niet toevoegen',
        variant: 'destructive',
      });
      return false;
    }
  }, [user?.id, user?.company_id, loadDrivers, toast]);

  // Remove a driver name
  const removeDriver = useCallback(async (driverId: string) => {
    try {
      const { error } = await supabase
        .from('shared_account_drivers')
        .update({ is_active: false })
        .eq('id', driverId);

      if (error) throw error;

      toast({
        title: 'Chauffeur verwijderd',
        description: 'Chauffeur is verwijderd uit de lijst',
      });

      await loadDrivers();
      return true;
    } catch (error) {
      console.error('Error removing driver:', error);
      toast({
        title: 'Fout',
        description: 'Kon chauffeur niet verwijderen',
        variant: 'destructive',
      });
      return false;
    }
  }, [loadDrivers, toast]);

  // Select a driver for the day
  const selectDriver = useCallback((driverName: string) => {
    setSelectedDriverName(driverName);
    safeLocalStorage.setItem('selectedDriverName', driverName);
    safeLocalStorage.setItem('selectedDriverId', driverName);
    safeSessionStorage.setItem('selectedDriverName', driverName);
    safeSessionStorage.setItem('selectedDriverId', driverName);
    safeLocalStorage.setItem('selectedDriverTimestamp', new Date().toISOString());
  }, []);

  // Clear driver selection
  const clearSelection = useCallback(() => {
    setSelectedDriverName(null);
    safeLocalStorage.removeItem('selectedDriverName');
    safeLocalStorage.removeItem('selectedDriverId');
    safeSessionStorage.removeItem('selectedDriverName');
    safeSessionStorage.removeItem('selectedDriverId');
    safeLocalStorage.removeItem('selectedDriverTimestamp');
  }, []);

  // Check if selection is still valid (same day)
  const isSelectionValid = useCallback(() => {
    const timestamp = safeLocalStorage.getItem('selectedDriverTimestamp');
    if (!timestamp) return false;

    const selectionDate = new Date(timestamp);
    const now = new Date();
    
    // Selection is valid if it's from today
    return selectionDate.toDateString() === now.toDateString();
  }, []);

  // Initialize on mount
  useEffect(() => {
    if (user?.id) {
      loadDrivers();
    }
  }, [user?.id, loadDrivers]);

  // Restore selection from storage
  useEffect(() => {
    const savedName = safeLocalStorage.getItem('selectedDriverName') || 
                      safeSessionStorage.getItem('selectedDriverName');
    
    if (savedName && isSelectionValid()) {
      setSelectedDriverName(savedName);
    } else if (savedName) {
      // Selection is from a previous day, clear it
      clearSelection();
    }
  }, [isSelectionValid, clearSelection]);

  // Check if shared account mode is active (has custom drivers OR just use account name)
  const isSharedAccountMode = drivers.length > 0;

  return {
    loading,
    drivers,
    selectedDriverName,
    isSharedAccountMode,
    getDriverOptions,
    loadDrivers,
    addDriver,
    removeDriver,
    selectDriver,
    clearSelection,
    isSelectionValid
  };
};
