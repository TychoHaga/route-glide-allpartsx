import React, { useState, useEffect } from 'react';
import DriverDashboard from '../DriverDashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Truck, Info } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

const AdminDriverView = () => {
  const { user } = useSimpleAuth();
  const [drivers, setDrivers] = useState<any[]>([]);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDrivers();
  }, [user?.company_id]);

  const loadDrivers = async () => {
    if (!user?.company_id) return;
    
    setLoading(true);
    try {
      // Fetch profiles for this company
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, name, email')
        .eq('company_id', user.company_id)
        .eq('is_active', true);

      // Fetch driver roles
      const { data: userRoles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .eq('role', 'driver');

      const driverIds = new Set(userRoles?.map(ur => ur.user_id) || []);
      const driverProfiles = profiles?.filter(p => driverIds.has(p.id)) || [];
      
      setDrivers(driverProfiles);
      
      // Auto-select first driver
      if (driverProfiles.length > 0 && !selectedDriverId) {
        setSelectedDriverId(driverProfiles[0].id);
      }
    } catch (error) {
      console.error('Error loading drivers:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center justify-between text-blue-800 dark:text-blue-200">
            <div className="flex items-center">
              <Truck className="w-5 h-5 mr-2" />
              Admin Driver Weergave
            </div>
            <Select value={selectedDriverId} onValueChange={setSelectedDriverId}>
              <SelectTrigger className="w-[240px] bg-card">
                <SelectValue placeholder="Selecteer chauffeur..." />
              </SelectTrigger>
              <SelectContent>
                {drivers.map(driver => (
                  <SelectItem key={driver.id} value={driver.id}>
                    {driver.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-start space-x-2">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5" />
            <p className="text-sm text-blue-700 dark:text-blue-300">
              Bekijk de driver weergave zoals de geselecteerde chauffeur deze ziet. 
              Gebruik dit om snel te controleren of routes en taken correct zijn ingesteld.
            </p>
          </div>
        </CardContent>
      </Card>
      
      {loading ? (
        <div className="text-center py-8 text-muted-foreground">
          Laden...
        </div>
      ) : !selectedDriverId ? (
        <div className="text-center py-8 text-muted-foreground">
          Geen chauffeurs beschikbaar
        </div>
      ) : (
        <div className="border-2 border-dashed border-blue-200 rounded-lg p-1">
          <DriverDashboard viewAsDriverId={selectedDriverId} />
        </div>
      )}
    </div>
  );
};

export default AdminDriverView;
