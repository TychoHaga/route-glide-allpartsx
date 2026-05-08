import { useState, useEffect } from 'react';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';

/**
 * Hook to manage driver selection persistence across sessions
 * Ensures driver selection survives page refreshes and browser restarts
 */
export const useDriverPersistence = () => {
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [isDriverSelected, setIsDriverSelected] = useState(false);
  const [selectionTimestamp, setSelectionTimestamp] = useState<string | null>(null);

  useEffect(() => {
    // Check both localStorage and sessionStorage for driver selection
    const localDriver = safeLocalStorage.getItem('selectedDriverId');
    const sessionDriver = safeSessionStorage.getItem('selectedDriverId');
    const timestamp = safeLocalStorage.getItem('selectedDriverTimestamp');

    // Prefer localStorage as it persists across browser sessions
    const driverId = localDriver || sessionDriver;
    
    if (driverId) {
      setSelectedDriverId(driverId);
      setIsDriverSelected(true);
      setSelectionTimestamp(timestamp);
      
      // Sync sessionStorage with localStorage
      if (!sessionDriver && localDriver) {
        safeSessionStorage.setItem('selectedDriverId', localDriver);
      }
    }
  }, []);

  const selectDriver = (driverId: string) => {
    const timestamp = new Date().toISOString();
    
    // Store in both storages for redundancy
    safeLocalStorage.setItem('selectedDriverId', driverId);
    safeSessionStorage.setItem('selectedDriverId', driverId);
    safeLocalStorage.setItem('selectedDriverTimestamp', timestamp);
    
    setSelectedDriverId(driverId);
    setIsDriverSelected(true);
    setSelectionTimestamp(timestamp);
  };

  const clearDriverSelection = () => {
    safeLocalStorage.removeItem('selectedDriverId');
    safeSessionStorage.removeItem('selectedDriverId');
    safeLocalStorage.removeItem('selectedDriverTimestamp');
    
    setSelectedDriverId(null);
    setIsDriverSelected(false);
    setSelectionTimestamp(null);
  };

  const isSelectionValid = () => {
    if (!selectedDriverId || !selectionTimestamp) return false;
    
    const selectionDate = new Date(selectionTimestamp);
    const now = new Date();
    
    // Selection is valid if it's from today
    return selectionDate.toDateString() === now.toDateString();
  };

  return {
    selectedDriverId,
    isDriverSelected,
    selectionTimestamp,
    selectDriver,
    clearDriverSelection,
    isSelectionValid,
  };
};
