import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Users, Plus, Trash2, User, ChevronDown, ChevronUp } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface SharedDriver {
  id: string;
  account_id: string;
  company_id: string;
  driver_name: string;
  is_active: boolean;
  created_at: string;
}

interface DriverAccount {
  id: string;
  name: string;
  email: string;
  sharedDrivers: SharedDriver[];
}

const SharedDriverManagement = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [driverAccounts, setDriverAccounts] = useState<DriverAccount[]>([]);
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());
  const [newDriverNames, setNewDriverNames] = useState<Record<string, string>>({});
  const [addingFor, setAddingFor] = useState<string | null>(null);

  // Load all driver accounts and their shared drivers
  const loadData = useCallback(async () => {
    if (!user?.company_id) return;

    try {
      setLoading(true);

      // Get all driver profiles in the company
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, name, email')
        .eq('company_id', user.company_id)
        .eq('approved', true)
        .eq('is_active', true);

      if (profilesError) throw profilesError;

      // Get user roles to filter only drivers
      const { data: userRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      // Filter only drivers
      const driverProfiles = profiles?.filter(profile => {
        return userRoles?.some(ur => ur.user_id === profile.id && ur.role === 'driver');
      }) || [];

      // Get all shared drivers for the company
      const { data: sharedDrivers, error: sharedError } = await supabase
        .from('shared_account_drivers')
        .select('*')
        .eq('company_id', user.company_id)
        .eq('is_active', true)
        .order('driver_name');

      if (sharedError) throw sharedError;

      // Combine data
      const accounts: DriverAccount[] = driverProfiles.map(profile => ({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        sharedDrivers: sharedDrivers?.filter(sd => sd.account_id === profile.id) || []
      }));

      setDriverAccounts(accounts);
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Fout bij laden',
        description: 'Kon gegevens niet laden',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.company_id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleAccount = (accountId: string) => {
    setExpandedAccounts(prev => {
      const next = new Set(prev);
      if (next.has(accountId)) {
        next.delete(accountId);
      } else {
        next.add(accountId);
      }
      return next;
    });
  };

  const handleAddDriver = async (accountId: string) => {
    const name = newDriverNames[accountId]?.trim();
    if (!name || !user?.company_id) return;

    setAddingFor(accountId);
    try {
      const { error } = await supabase
        .from('shared_account_drivers')
        .insert({
          account_id: accountId,
          company_id: user.company_id,
          driver_name: name,
          is_active: true
        });

      if (error) throw error;

      toast({
        title: 'Chauffeur toegevoegd',
        description: `${name} is toegevoegd`,
      });

      setNewDriverNames(prev => ({ ...prev, [accountId]: '' }));
      await loadData();
    } catch (error) {
      console.error('Error adding driver:', error);
      toast({
        title: 'Fout',
        description: 'Kon chauffeur niet toevoegen',
        variant: 'destructive',
      });
    } finally {
      setAddingFor(null);
    }
  };

  const handleRemoveDriver = async (driverId: string, driverName: string) => {
    try {
      const { error } = await supabase
        .from('shared_account_drivers')
        .update({ is_active: false })
        .eq('id', driverId);

      if (error) throw error;

      toast({
        title: 'Chauffeur verwijderd',
        description: `${driverName} is verwijderd`,
      });

      await loadData();
    } catch (error) {
      console.error('Error removing driver:', error);
      toast({
        title: 'Fout',
        description: 'Kon chauffeur niet verwijderen',
        variant: 'destructive',
      });
    }
  };

  if (loading && driverAccounts.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Laden...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Gedeelde Chauffeur Accounts
        </CardTitle>
        <CardDescription>
          Beheer extra chauffeur namen per account. Meerdere chauffeurs kunnen hetzelfde account gebruiken.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {driverAccounts.length === 0 ? (
          <div className="text-center text-muted-foreground py-4">
            Geen chauffeur accounts gevonden
          </div>
        ) : (
          driverAccounts.map(account => (
            <Collapsible
              key={account.id}
              open={expandedAccounts.has(account.id)}
              onOpenChange={() => toggleAccount(account.id)}
            >
              <div className="border rounded-lg">
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-between p-4 h-auto"
                  >
                    <div className="flex items-center gap-3">
                      <User className="h-5 w-5 text-muted-foreground" />
                      <div className="text-left">
                        <div className="font-medium">{account.name}</div>
                        <div className="text-sm text-muted-foreground">{account.email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {account.sharedDrivers.length > 0 && (
                        <Badge variant="secondary">
                          +{account.sharedDrivers.length} extra
                        </Badge>
                      )}
                      {expandedAccounts.has(account.id) ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-4 pb-4 space-y-3 border-t pt-3">
                    {/* Default account name */}
                    <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-md">
                      <span className="text-sm flex-1">{account.name}</span>
                      <Badge variant="outline" className="text-xs">Standaard</Badge>
                    </div>

                    {/* Extra driver names */}
                    {account.sharedDrivers.map(driver => (
                      <div key={driver.id} className="flex items-center gap-2 p-2 bg-muted/30 rounded-md">
                        <span className="text-sm flex-1">{driver.driver_name}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveDriver(driver.id, driver.driver_name)}
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}

                    {/* Add new driver */}
                    <div className="flex gap-2 pt-2">
                      <Input
                        placeholder="Nieuwe chauffeur naam..."
                        value={newDriverNames[account.id] || ''}
                        onChange={(e) => setNewDriverNames(prev => ({
                          ...prev,
                          [account.id]: e.target.value
                        }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddDriver(account.id)}
                      />
                      <Button
                        onClick={() => handleAddDriver(account.id)}
                        disabled={addingFor === account.id || !newDriverNames[account.id]?.trim()}
                        size="sm"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CollapsibleContent>
              </div>
            </Collapsible>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export default SharedDriverManagement;
