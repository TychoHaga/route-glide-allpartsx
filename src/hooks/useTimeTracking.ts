import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { CompanyTimeSettings, TimeEntry } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';

export const useTimeTracking = (companyId?: string) => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [timeSettings, setTimeSettings] = useState<CompanyTimeSettings | null>(null);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [activeEntry, setActiveEntry] = useState<TimeEntry | null>(null);

  // Use provided companyId or fall back to user's company_id
  const targetCompanyId = companyId || user?.company_id;

  // Load company time settings
  const loadTimeSettings = async () => {
    if (!targetCompanyId) return;

    try {
      const { data, error } = await supabase
        .from('company_time_settings')
        .select('*')
        .eq('company_id', targetCompanyId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      setTimeSettings(data || null);
    } catch (error) {
      console.error('Error loading time settings:', error);
    }
  };

  // Load time entries
  const loadTimeEntries = async (startDate?: string, endDate?: string) => {
    if (!user) return;

    try {
      setLoading(true);
      let query = supabase
        .from('time_entries')
        .select(`
          *,
          routes:route_id(name)
        `)
        .order('start_time', { ascending: false });

      // Filter by date range if provided
      if (startDate && endDate) {
        query = query
          .gte('start_time', startDate)
          .lte('start_time', endDate + 'T23:59:59.999Z');
      }

      // Show only user's entries for drivers, all company entries for admins
      if (user?.roles?.includes('driver')) {
        query = query.eq('user_id', user.id);
      }

      const { data, error } = await query;

      if (error) throw error;

      setTimeEntries((data || []) as TimeEntry[]);

      // Find active entry
      const active = data?.find(entry => entry.status === 'active' && !entry.end_time);
      setActiveEntry(active ? active as TimeEntry : null);
    } catch (error) {
      console.error('Error loading time entries:', error);
      toast({
        title: 'Fout',
        description: 'Kon tijdregistraties niet laden',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  // Start time tracking with automatic detection
  const startTimeEntry = async (routeId?: string, notes?: string, isAutomatic = false, driverName?: string) => {
    if (!user || activeEntry) return;
    if (!targetCompanyId) return;

    try {
      const now = new Date().toISOString();
      const isWeekend = new Date().getDay() === 0 || new Date().getDay() === 6;

      // Get driver name from parameter or localStorage
      const effectiveDriverName = driverName || 
        safeLocalStorage.getItem('selectedDriverName') || 
        safeSessionStorage.getItem('selectedDriverName') ||
        null;

      const { data, error } = await supabase
        .from('time_entries')
        .insert({
          company_id: targetCompanyId,
          user_id: user.id,
          route_id: routeId,
          start_time: now,
          is_weekend: isWeekend,
          notes: notes,
          status: 'active',
          auto_started: isAutomatic,
          driver_name: effectiveDriverName
        })
        .select()
        .single();

      if (error) throw error;

      setActiveEntry(data as TimeEntry);
      await loadTimeEntries();

      toast({
        title: isAutomatic ? 'Tijd automatisch gestart' : 'Tijd gestart',
        description: effectiveDriverName 
          ? `Tijdregistratie gestart voor ${effectiveDriverName}`
          : 'Je tijd wordt nu bijgehouden'
      });

      return data;
    } catch (error) {
      console.error('Error starting time entry:', error);
      toast({
        title: 'Error',
        description: 'Kon tijdregistratie niet starten',
        variant: 'destructive'
      });
    }
  };

  // Stop time tracking
  const stopTimeEntry = async (breakDuration = 0, notes?: string) => {
    if (!activeEntry) return;

    try {
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('time_entries')
        .update({
          end_time: now,
          break_duration_minutes: breakDuration,
          notes: notes || activeEntry.notes,
          status: 'completed'
        })
        .eq('id', activeEntry.id)
        .select()
        .single();

      if (error) throw error;

      setActiveEntry(null);
      await loadTimeEntries();

      toast({
        title: 'Tijd gestopt',
        description: 'Je tijdregistratie is afgerond'
      });

      return data;
    } catch (error) {
      console.error('Error stopping time entry:', error);
      toast({
        title: 'Fout',
        description: 'Kon tijdregistratie niet stoppen',
        variant: 'destructive'
      });
    }
  };

  // Update time settings
  const updateTimeSettings = async (settings: Partial<CompanyTimeSettings>) => {
    if (!targetCompanyId) return;

    try {
      const { data, error } = await supabase
        .from('company_time_settings')
        .upsert(
          {
            company_id: targetCompanyId,
            ...settings
          },
          { onConflict: 'company_id' }
        )
        .select()
        .single();

      if (error) throw error;

      setTimeSettings(data);
      toast({
        title: 'Instellingen opgeslagen',
        description: 'Tijdregistratie-instellingen zijn bijgewerkt'
      });

      return data;
    } catch (error) {
      console.error('Error updating time settings:', error);
      toast({
        title: 'Fout',
        description: 'Kon instellingen niet opslaan',
        variant: 'destructive'
      });
    }
  };

  // Approve time entry (admin only)
  const approveTimeEntry = async (entryId: string) => {
    if (!user || !['admin', 'super_admin'].includes(user.role)) return;

    try {
      const { data, error } = await supabase
        .from('time_entries')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: new Date().toISOString()
        })
        .eq('id', entryId)
        .select()
        .single();

      if (error) throw error;

      await loadTimeEntries();
      toast({
        title: 'Goedgekeurd',
        description: 'De tijdregistratie is goedgekeurd'
      });

      return data;
    } catch (error) {
      console.error('Error approving time entry:', error);
      toast({
        title: 'Fout',
        description: 'Kon tijdregistratie niet goedkeuren',
        variant: 'destructive'
      });
    }
  };

  useEffect(() => {
    // Reset state when company changes
    setTimeSettings(null);
    setTimeEntries([]);
    setActiveEntry(null);
    
    if (user && targetCompanyId) {
      loadTimeSettings();
      loadTimeEntries();
    }
  }, [user, targetCompanyId]);

  return {
    loading,
    timeSettings,
    timeEntries,
    activeEntry,
    loadTimeSettings,
    loadTimeEntries,
    startTimeEntry,
    stopTimeEntry,
    updateTimeSettings,
    approveTimeEntry
  };
};