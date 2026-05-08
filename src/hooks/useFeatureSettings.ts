import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';

export const DEFAULT_FAILURE_REASONS: { label: string }[] = [
  { label: 'Niet thuis' },
  { label: 'Adres niet gevonden' },
  { label: 'Geweigerd' },
  { label: 'Gesloten' },
];

const normalizeFailureReasons = (raw: any): { label: string }[] => {
  if (!Array.isArray(raw)) return DEFAULT_FAILURE_REASONS;
  return raw
    .map((r) => (typeof r === 'string' ? { label: r } : r && typeof r.label === 'string' ? { label: r.label } : null))
    .filter(Boolean) as { label: string }[];
};

export interface CompanyFeatureSettings {
  id: string;
  company_id: string;
  photo_required_on_delivery: boolean;
  returns_enabled: boolean;
  live_location_enabled: boolean;
  location_update_interval: number;
  auto_time_tracking_enabled: boolean;
  customer_tracking_enabled: boolean;
  tracking_update_interval_seconds: number;
  customer_map_enabled: boolean;
  signature_required_on_delivery: boolean;
  failure_reasons_enabled: boolean;
  failure_reasons: { label: string }[];
  barcode_scanning_enabled: boolean;
  fuel_price_per_liter: number;
  time_cost_per_minute: number;
  fuel_saving_percentage: number;
  created_at: string;
  updated_at: string;
}

export const useFeatureSettings = (companyId?: string) => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<CompanyFeatureSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Use provided companyId or fall back to user's company_id
  const targetCompanyId = companyId || user?.company_id;

  const makeDefaultSettings = (company_id: string): CompanyFeatureSettings => {
    const now = new Date().toISOString();
    return {
      id: '00000000-0000-0000-0000-000000000000',
      company_id,
      photo_required_on_delivery: false,
      returns_enabled: true,
      live_location_enabled: true,
      location_update_interval: 30,
      auto_time_tracking_enabled: false,
      customer_tracking_enabled: true,
      tracking_update_interval_seconds: 60,
      customer_map_enabled: true,
      signature_required_on_delivery: false,
      failure_reasons_enabled: true,
      failure_reasons: DEFAULT_FAILURE_REASONS,
      barcode_scanning_enabled: false,
      fuel_price_per_liter: 1.65,
      time_cost_per_minute: 0.50,
      fuel_saving_percentage: 5,
      created_at: now,
      updated_at: now,
    };
  };

  const fetchSettings = async () => {
    if (!targetCompanyId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('company_feature_settings')
        .select('*')
        .eq('company_id', targetCompanyId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        // Drivers/customers should not try to create settings rows (RLS may block); use safe defaults.
        if (!user || user?.roles?.includes('driver') || user?.roles?.includes('customer')) {
          setSettings(makeDefaultSettings(targetCompanyId));
          return;
        }

        // Admins can initialize defaults
        const { data: newSettings, error: createError } = await supabase
          .from('company_feature_settings')
          .upsert(
            {
              company_id: targetCompanyId,
              photo_required_on_delivery: false,
              returns_enabled: true,
              live_location_enabled: true,
              location_update_interval: 30,
              auto_time_tracking_enabled: false,
              customer_tracking_enabled: true,
              tracking_update_interval_seconds: 60,
              customer_map_enabled: true,
              signature_required_on_delivery: false,
              failure_reasons_enabled: true,
              barcode_scanning_enabled: false,
            },
            { onConflict: 'company_id' }
          )
          .select()
          .single();

        if (createError) throw createError;
        setSettings({ ...newSettings, failure_reasons: normalizeFailureReasons((newSettings as any).failure_reasons) } as CompanyFeatureSettings);
      } else {
        setSettings({ ...data, failure_reasons: normalizeFailureReasons((data as any).failure_reasons) } as CompanyFeatureSettings);
      }
    } catch (error) {
      console.error('Error fetching feature settings:', error);

      // For drivers/customers: don't block login/UX because settings table is protected.
      if (targetCompanyId && (user?.roles?.includes('driver') || user?.roles?.includes('customer'))) {
        setSettings(makeDefaultSettings(targetCompanyId));
        return;
      }

      toast({
        title: 'Fout bij ophalen instellingen',
        description: 'Kon de functie-instellingen niet ophalen.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = async (updates: Partial<Omit<CompanyFeatureSettings, 'id' | 'company_id' | 'created_at' | 'updated_at'>>) => {
    if (!targetCompanyId || !settings) return;

    try {
      const { data, error } = await supabase
        .from('company_feature_settings')
        .update(updates)
        .eq('company_id', targetCompanyId)
        .select()
        .single();

      if (error) throw error;

      setSettings({ ...data, failure_reasons: normalizeFailureReasons((data as any).failure_reasons) } as CompanyFeatureSettings);
      toast({
        title: "Instellingen opgeslagen",
        description: "De functie-instellingen zijn succesvol bijgewerkt.",
      });
    } catch (error) {
      console.error('Error updating feature settings:', error);
      toast({
        title: "Fout bij opslaan",
        description: "Kon de instellingen niet opslaan.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    // Reset state when company changes
    setSettings(null);
    setLoading(true);
    
    if (targetCompanyId) {
      fetchSettings();
    }
  }, [targetCompanyId]);

  return {
    settings,
    loading,
    updateSettings,
    refetch: fetchSettings,
  };
};