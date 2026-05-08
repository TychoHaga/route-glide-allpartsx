import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { AuthUser } from '@/types/auth';
import { UserPlus, Shield, Clock, CheckCircle, Trash2, UserX, Edit, Settings, Mail } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { logger, getErrorMessage } from '@/utils/logger';

interface UserManagementProps {
  companyId?: string;
}

const UserManagement = ({ companyId }: UserManagementProps = {}) => {
  const { user } = useSimpleAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [pendingUsers, setPendingUsers] = useState<AuthUser[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const { toast } = useToast();
  
  const [newUser, setNewUser] = useState({
    email: '',
    name: '',
    role: 'driver' as 'super_admin' | 'admin' | 'balie' | 'driver' | 'customer',
    company_id: ''
  });

  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingInvitation, setIsCreatingInvitation] = useState(false);
  const [invitationResult, setInvitationResult] = useState<any>(null);
  const [cleanupEmail, setCleanupEmail] = useState('');
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [newRole, setNewRole] = useState<'super_admin' | 'admin' | 'balie' | 'driver' | 'customer'>('driver');
  const [newCompanyId, setNewCompanyId] = useState<string>('');
  const [editingPersonalInfo, setEditingPersonalInfo] = useState<AuthUser | null>(null);
  const [editedName, setEditedName] = useState('');
  const [editedEmail, setEditedEmail] = useState('');

  const formatLastSeen = (lastSeenAt: string | null): string => {
    if (!lastSeenAt) return 'Nooit';
    
    const now = new Date();
    const lastSeen = new Date(lastSeenAt);
    const diffMs = now.getTime() - lastSeen.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Nu online';
    if (diffMins < 60) return `${diffMins} min geleden`;
    if (diffHours < 24) return `${diffHours} uur geleden`;
    if (diffDays < 30) return `${diffDays} dagen geleden`;
    
    return lastSeen.toLocaleDateString('nl-NL');
  };

  const loadUsers = async () => {
    try {
      let userQuery = supabase
        .from('profiles')
        .select('*')
        .eq('approved', true)
        .order('created_at', { ascending: false });

      let pendingQuery = supabase
        .from('profiles')
        .select('*')
        .eq('approved', false)
        .order('created_at', { ascending: false });

      // Filter by companyId prop if provided (when opened from CompanyManagement)
      if (companyId) {
        userQuery = userQuery.eq('company_id', companyId);
        pendingQuery = pendingQuery.eq('company_id', companyId);
      }
      // Otherwise, if user is admin (not super_admin), only show users from their company
      else if (user?.role === 'admin') {
        userQuery = userQuery.eq('company_id', user.company_id);
        pendingQuery = pendingQuery.eq('company_id', user.company_id);
      }

      const { data: approvedData, error: approvedError } = await userQuery;
      if (approvedError) throw approvedError;

      const { data: pendingData, error: pendingError } = await pendingQuery;
      if (pendingError) throw pendingError;
      
      // Filter out super_admins based on user_roles if user is admin
      let filteredApprovedData = approvedData || [];
      let filteredPendingData = pendingData || [];
      
      if (user?.role === 'admin') {
        // Get super_admin user_ids
        const { data: superAdminRoles } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'super_admin');
        
        const superAdminIds = new Set((superAdminRoles || []).map(r => r.user_id));
        
        // Filter out super_admins
        filteredApprovedData = filteredApprovedData.filter(u => !superAdminIds.has(u.id));
        filteredPendingData = filteredPendingData.filter(u => !superAdminIds.has(u.id));
      }

      // Fetch roles for all users
      const allUserIds = [
        ...filteredApprovedData.map(u => u.id),
        ...filteredPendingData.map(u => u.id)
      ];

      const { data: rolesData } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', allUserIds);

      // Transform data to AuthUser format with roles
      const transformUser = (profile: any): AuthUser => {
        const userRoles = rolesData?.filter(r => r.user_id === profile.id) || [];
        const roles = userRoles.map(r => r.role as 'super_admin' | 'admin' | 'balie' | 'driver' | 'customer');
        const primary_role = roles.includes('super_admin') 
          ? 'super_admin' 
          : roles.includes('admin') 
            ? 'admin' 
            : roles.includes('balie')
              ? 'balie'
              : roles.includes('driver')
                ? 'driver'
                : roles.includes('customer')
                  ? 'customer'
                  : 'driver';

        return {
          ...profile,
          roles: roles.length > 0 ? roles : [profile.role || 'driver'],
          primary_role,
          role: primary_role // backwards compatibility
        };
      };

      setUsers((approvedData || []).map(transformUser));
      setPendingUsers((pendingData || []).map(transformUser));
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadCompanies = async () => {
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setCompanies(data || []);
    } catch (error) {
      console.error('Error loading companies:', error);
    }
  };

  useEffect(() => {
    loadUsers();
    loadCompanies();
    
    // Set default company_id: use prop if available, otherwise user's company
    const defaultCompanyId = companyId || (user?.role === 'admin' ? user.company_id : '');
    if (defaultCompanyId && !newUser.company_id) {
      setNewUser(prev => ({ ...prev, company_id: defaultCompanyId }));
    }
  }, [user, companyId]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newUser.email || !newUser.name) {
      toast({
        title: "Validatie fout",
        description: "E-mail en naam zijn verplicht",
        variant: "destructive",
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newUser.email)) {
      toast({
        title: "Validatie fout",
        description: "Ongeldig email adres",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);

    try {
      logger.log('📧 Inviting user via Supabase Auth:', newUser);
      
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          company_id: newUser.company_id || null
        }
      });

      if (error) {
        console.error('❌ Edge function error:', error);
        throw new Error(getErrorMessage(error) || 'Fout bij aanroepen edge function');
      }

      if (data?.error) {
        console.error('❌ Function returned error:', data.error);
        throw new Error(data.error);
      }

      if (!data?.success) {
        console.error('❌ Function failed:', data);
        throw new Error('Edge function returned failure');
      }

      logger.log('✅ User invited successfully:', data.user);

      toast({
        title: "Gebruiker uitgenodigd",
        description: `✅ Uitnodiging verstuurd naar ${newUser.email}`,
      });

      // Reset form
      setNewUser({
        email: '',
        name: '',
        role: 'driver',
        company_id: user?.role === 'admin' ? user.company_id || '' : ''
      });

      await loadUsers();

    } catch (error: unknown) {
      console.error('❌ Invite user error:', error);
      toast({
        title: "Fout bij uitnodigen gebruiker",
        description: getErrorMessage(error) || "Er is een onbekende fout opgetreden",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newUser.email || !newUser.name) {
      toast({
        title: "Incomplete gegevens",
        description: "E-mail en naam zijn verplicht",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingInvitation(true);
    
    try {
      logger.log('🔗 Creating invitation link...');

      const { data, error } = await supabase.functions.invoke('create-invitation-link', {
        body: {
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          companyId: newUser.company_id || null
        }
      });

      if (error) {
        console.error('❌ Invitation function error:', error);
        throw new Error(getErrorMessage(error) || 'Fout bij aanroepen invitation function');
      }

      if (data?.error) {
        console.error('❌ Function returned error:', data.error);
        throw new Error(data.error);
      }

      if (!data?.success) {
        console.error('❌ Function failed:', data);
        throw new Error('Invitation function returned failure');
      }

      logger.log('✅ Invitation created successfully:', data);
      setInvitationResult(data);

      toast({
        title: "Uitnodigingslink aangemaakt",
        description: `Uitnodigingslink voor ${newUser.name} is gereed. Kopieer de gegevens hieronder.`,
      });

      // Reset form
      setNewUser({
        email: '',
        name: '',
        role: 'driver',
        company_id: user?.role === 'admin' ? user.company_id || '' : ''
      });

      // Reload users
      await loadUsers();

    } catch (error: unknown) {
      console.error('❌ Create invitation error:', error);
      toast({
        title: "Fout bij aanmaken uitnodiging",
        description: getErrorMessage(error) || "Er is een onbekende fout opgetreden",
        variant: "destructive",
      });
    } finally {
      setIsCreatingInvitation(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "Gekopieerd",
        description: "Tekst is gekopieerd naar het klembord",
      });
    });
  };

  const handleApproveUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          approved: true,
          approved_by: user?.id,
          approved_at: new Date().toISOString()
        } as any)
        .eq('id', userId);
      
      if (error) throw error;

      toast({
        title: "Gebruiker goedgekeurd",
        description: "De gebruiker kan nu inloggen",
      });

      loadUsers();
    } catch (error: unknown) {
      console.error('Error approving user:', error);
      toast({
        title: "Fout bij goedkeuren",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    // Extra security check: prevent admins from deleting super_admins
    const userToDelete = users.find(u => u.id === userId) || pendingUsers.find(u => u.id === userId);
    if (user?.role === 'admin' && userToDelete?.role === 'super_admin') {
      toast({
        title: "Ongeautoriseerde actie",
        description: "Je hebt geen toestemming om deze gebruiker te verwijderen",
        variant: "destructive",
      });
      return;
    }

    try {
      // First, set approved_by to NULL for all users that were approved by this user
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ approved_by: null })
        .eq('approved_by', userId);
      
      if (updateError) {
        console.error('Error updating approved_by references:', updateError);
        throw updateError;
      }

      // Delete user via edge function (handles auth + profile cascade)
      const userEmail = userToDelete?.email;
      if (!userEmail) throw new Error('Gebruiker email niet gevonden');

      const { data, error: deleteError } = await supabase.functions.invoke('delete-auth-user', {
        body: { email: userEmail }
      });

      if (deleteError) throw deleteError;
      if (data?.error) throw new Error(data.error);

      toast({
        title: "Gebruiker verwijderd",
        description: `${userName} is succesvol verwijderd`,
      });

      loadUsers();
    } catch (error: unknown) {
      console.error('Error deleting user:', error);
      toast({
        title: "Fout bij verwijderen",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  const handleDeleteAuthUser = async (email: string) => {
    try {
      logger.log('🧹 Deleting auth user with email:', email);

      const { data, error } = await supabase.functions.invoke('delete-auth-user', {
        body: { email }
      });

      if (error) {
        console.error('❌ Edge function error:', error);
        throw new Error(getErrorMessage(error) || 'Edge function failed');
      }

      toast({
        title: "Auth gebruiker verwijderd",
        description: `Gebruiker met email ${email} is verwijderd uit auth.users`,
      });

    } catch (error: unknown) {
      console.error('Error deleting auth user:', error);
      toast({
        title: "Fout bij verwijderen auth gebruiker",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  const handleChangeRole = async (userId: string, currentRole: string) => {
    if (!editingUser) return;
    
    try {
      // Use the new secure edge function for role management
      const { data, error } = await supabase.functions.invoke('manage-user-roles', {
        body: {
          action: 'change',
          userId: userId,
          role: newRole,
          companyId: editingUser.company_id
        }
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      toast({
        title: "Rol gewijzigd",
        description: `Gebruiker rol is gewijzigd van ${currentRole} naar ${newRole}`,
      });

      setEditingUser(null);
      loadUsers();
    } catch (error: unknown) {
      console.error('Error changing role:', error);
      toast({
        title: "Fout bij wijzigen rol",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  const handleChangeCompany = async (userId: string) => {
    if (!editingUser) return;
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ company_id: newCompanyId || null })
        .eq('id', userId);
      
      if (error) throw error;

      const oldCompany = companies?.find(c => c.id === editingUser.company_id)?.name || 'Geen bedrijf';
      const newCompany = companies?.find(c => c.id === newCompanyId)?.name || 'Geen bedrijf';

      toast({
        title: "Bedrijf gewijzigd",
        description: `Gebruiker bedrijf is gewijzigd van ${oldCompany} naar ${newCompany}`,
      });

      setEditingUser(null);
      loadUsers();
    } catch (error: unknown) {
      console.error('Error changing company:', error);
      toast({
        title: "Fout bij wijzigen bedrijf",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  const handleUpdatePersonalInfo = async (userId: string) => {
    if (!editingPersonalInfo) return;
    
    // Validation
    if (!editedName.trim()) {
      toast({
        title: "Validatie fout",
        description: "Naam is verplicht",
        variant: "destructive",
      });
      return;
    }

    if (!editedEmail.trim()) {
      toast({
        title: "Validatie fout",
        description: "Email is verplicht",
        variant: "destructive",
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editedEmail)) {
      toast({
        title: "Validatie fout",
        description: "Ongeldig email adres",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          name: editedName.trim(),
          email: editedEmail.trim().toLowerCase()
        })
        .eq('id', userId);
      
      if (error) throw error;

      toast({
        title: "Persoonlijke gegevens bijgewerkt",
        description: `Gegevens voor ${editedName} zijn succesvol bijgewerkt`,
      });

      setEditingPersonalInfo(null);
      setEditedName('');
      setEditedEmail('');
      loadUsers();
    } catch (error: unknown) {
      console.error('Error updating personal info:', error);
      toast({
        title: "Fout bij bijwerken gegevens",
        description: getErrorMessage(error) || "Er is een fout opgetreden",
        variant: "destructive",
      });
    }
  };

  // Filter users based on role
  const filteredUsers = users?.filter(u => {
    if (user?.role === 'super_admin') return true;
    if (user?.role === 'admin') return u.company_id === user.company_id;
    return false;
  }) || [];

  const filteredPendingUsers = pendingUsers?.filter(u => {
    if (user?.role === 'super_admin') return true;
    if (user?.role === 'admin') return u.company_id === user.company_id;
    return false;
  }) || [];

  // Get available roles based on current user's role
  const getAvailableRoles = () => {
    if (user?.role === 'super_admin') {
      return [
        { value: 'super_admin', label: 'Super Admin' },
        { value: 'admin', label: 'Admin' },
        { value: 'balie', label: 'Balie' },
        { value: 'driver', label: 'Chauffeur' },
        { value: 'customer', label: 'Klant' }
      ];
    } else if (user?.role === 'admin') {
      return [
        { value: 'admin', label: 'Admin' },
        { value: 'balie', label: 'Balie' },
        { value: 'driver', label: 'Chauffeur' },
        { value: 'customer', label: 'Klant' }
      ];
    }
    return [];
  };

  // Drivers can't access user management at all
  if (user?.role === 'driver') {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold">Geen toegang</h3>
            <p className="text-muted-foreground">Als chauffeur heb je geen toegang tot gebruikersbeheer.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const availableRoles = getAvailableRoles();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Nieuwe Gebruiker Toevoegen
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="name">Naam</Label>
                <Input
                  id="name"
                  value={newUser.name}
                  onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
            </div>
          
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="role">Rol</Label>
                <Select value={newUser.role} onValueChange={(value: 'super_admin' | 'admin' | 'driver' | 'customer') => 
                  setNewUser(prev => ({ ...prev, role: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map(role => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="company">Bedrijf</Label>
                {user?.role === 'super_admin' ? (
                  <Select value={newUser.company_id} onValueChange={(value) => 
                    setNewUser(prev => ({ ...prev, company_id: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecteer bedrijf" />
                    </SelectTrigger>
                    <SelectContent>
                      {companies?.map(company => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={companies?.find(c => c.id === user?.company_id)?.name || 'Eigen bedrijf'}
                    disabled
                  className="bg-muted"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Button type="submit" disabled={isCreating} className="w-full">
                {isCreating ? 'Uitnodigen...' : 'Gebruiker Uitnodigen'}
              </Button>
              
              <Button 
                type="button" 
                onClick={handleCreateInvitation}
                disabled={isCreatingInvitation} 
                variant="outline" 
                className="w-full"
              >
                {isCreatingInvitation ? 'Uitnodiging maken...' : 'Maak Uitnodigingslink (handmatig delen)'}
              </Button>
              
              <p className="text-xs text-muted-foreground text-center">
                Supabase verstuurt automatisch de uitnodigingsmail
              </p>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Invitation Result Card */}
      {invitationResult && (
        <Card className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
          <CardHeader>
            <CardTitle className="text-green-800 dark:text-green-200">
              ✅ Uitnodigingslink Gereed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-card p-4 rounded-lg border">
              <h4 className="font-semibold mb-2">Gebruikersgegevens:</h4>
              <p><strong>Naam:</strong> {invitationResult.name}</p>
              <p><strong>E-mail:</strong> {invitationResult.email}</p>
              <p><strong>Rol:</strong> {invitationResult.role}</p>
            </div>
            
            <div className="bg-card p-4 rounded-lg border">
              <h4 className="font-semibold mb-2">Uitnodigingslink:</h4>
              <div className="flex gap-2">
                <Input 
                  value={invitationResult.reset_link} 
                  readOnly 
                  className="font-mono text-xs"
                />
                <Button 
                  onClick={() => copyToClipboard(invitationResult.reset_link)}
                  size="sm"
                >
                  Kopieer
                </Button>
              </div>
            </div>
            
            <div className="bg-card p-4 rounded-lg border">
              <h4 className="font-semibold mb-2">Volledige uitnodiging (om te delen):</h4>
              <div className="flex gap-2">
                <textarea 
                  value={invitationResult.instructions.share_message}
                  readOnly 
                  className="w-full p-2 border rounded text-xs h-32 font-mono"
                />
                <Button 
                  onClick={() => copyToClipboard(invitationResult.instructions.share_message)}
                  size="sm"
                  className="self-start"
                >
                  Kopieer
                </Button>
              </div>
            </div>
            
            <Button 
              onClick={() => setInvitationResult(null)} 
              variant="outline" 
              className="w-full"
            >
              Sluiten
            </Button>
          </CardContent>
        </Card>
      )}

      {filteredPendingUsers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Wachtend op Goedkeuring ({filteredPendingUsers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {filteredPendingUsers.map(pendingUser => (
                <div key={pendingUser.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <div className="font-medium">{pendingUser.name}</div>
                    <div className="text-sm text-gray-600">{pendingUser.email}</div>
                    <Badge variant="outline" className="mt-1">
                      {pendingUser.role}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleApproveUser(pendingUser.id)}
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Goedkeuren
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Gebruiker verwijderen</AlertDialogTitle>
                          <AlertDialogDescription>
                            Weet je zeker dat je {pendingUser.name} ({pendingUser.email}) wilt verwijderen? Dit kan niet ongedaan worden gemaakt.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuleren</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDeleteUser(pendingUser.id, pendingUser.name)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Verwijderen
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Goedgekeurde Gebruikers ({filteredUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
           <div className="space-y-3">
              {filteredUsers.map(approvedUser => (
                <div key={approvedUser.id} className="flex flex-col sm:flex-row sm:items-start justify-between p-3 border rounded-lg gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-left">{approvedUser.name}</div>
                    <div className="text-sm text-gray-600 text-left">{approvedUser.email}</div>
                    {user?.role === 'super_admin' && (
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <Clock className="w-3 h-3" />
                        <span>Laatst gezien: {formatLastSeen(approvedUser.last_seen_at)}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 mt-2">
                      <Badge variant={approvedUser.role === 'super_admin' ? 'default' : approvedUser.role === 'balie' ? 'outline' : 'secondary'} className="text-xs">
                        {approvedUser.role === 'super_admin' ? 'Super Admin' : approvedUser.role === 'admin' ? 'Admin' : approvedUser.role === 'balie' ? 'Balie' : approvedUser.role === 'customer' ? 'Klant' : 'Chauffeur'}
                      </Badge>
                      <Badge variant="outline" className="text-green-600 text-xs">
                        Goedgekeurd
                      </Badge>
                    </div>
                  </div>
                   <div className="flex flex-col sm:flex-row items-start gap-2 sm:gap-3 flex-shrink-0">
                     <div className="text-sm text-gray-500 text-left truncate max-w-full sm:max-w-xs">
                       {companies?.find(c => c.id === approvedUser.company_id)?.name || 'Geen bedrijf'}
                     </div>
                       <div className="flex gap-2">
                         {/* Personal info editing - accessible to both admin and super_admin */}
                         {(user?.role === 'admin' || user?.role === 'super_admin') && approvedUser.id !== user?.id && (
                           <Dialog>
                             <DialogTrigger asChild>
                               <Button
                                 variant="outline"
                                 size="sm"
                                 className="p-2 touch-manipulation"
                                 onClick={() => {
                                   setEditingPersonalInfo(approvedUser);
                                   setEditedName(approvedUser.name);
                                   setEditedEmail(approvedUser.email);
                                 }}
                               >
                                 <Edit className="w-4 h-4" />
                                 <span className="sr-only">Persoonlijke gegevens bewerken</span>
                               </Button>
                             </DialogTrigger>
                             <DialogContent>
                               <DialogHeader>
                                 <DialogTitle>Persoonlijke gegevens bewerken: {editingPersonalInfo?.name}</DialogTitle>
                               </DialogHeader>
                               <div className="space-y-4">
                                 <div>
                                   <Label htmlFor="editedName">Naam</Label>
                                   <Input
                                     id="editedName"
                                     value={editedName}
                                     onChange={(e) => setEditedName(e.target.value)}
                                     placeholder="Voer naam in"
                                   />
                                 </div>
                                 <div>
                                   <Label htmlFor="editedEmail">Email</Label>
                                   <Input
                                     id="editedEmail"
                                     type="email"
                                     value={editedEmail}
                                     onChange={(e) => setEditedEmail(e.target.value)}
                                     placeholder="Voer email in"
                                   />
                                 </div>
                                 <Button 
                                   onClick={() => handleUpdatePersonalInfo(editingPersonalInfo?.id || '')}
                                   className="w-full"
                                 >
                                   Gegevens Bijwerken
                                 </Button>
                               </div>
                             </DialogContent>
                           </Dialog>
                         )}

                         {/* Admins and super admins can change roles */}
                          {(user?.role === 'super_admin' || (user?.role === 'admin' && approvedUser.role !== 'super_admin')) && approvedUser.id !== user?.id && (
                           <Dialog>
                             <DialogTrigger asChild>
                               <Button
                                 variant="outline"
                                 size="sm"
                                 className="p-2 touch-manipulation"
                                   onClick={() => {
                                     logger.log('Edit button clicked for user:', approvedUser);
                                     logger.log('Current user:', user);
                                     logger.log('User role:', user?.role);
                                     
                                     try {
                                       setEditingUser(approvedUser);
                                       setNewRole(approvedUser.role as 'super_admin' | 'admin' | 'driver' | 'customer');
                                       setNewCompanyId(approvedUser.company_id || '');
                                       
                                       logger.log('Edit state set successfully');
                                     } catch (error) {
                                       console.error('Error setting edit state:', error);
                                       toast({
                                         title: "Fout bij openen bewerk formulier",
                                         description: "Er is een fout opgetreden bij het openen van het bewerk formulier",
                                         variant: "destructive",
                                       });
                                     }
                                   }}
                               >
                                 <Settings className="w-4 h-4" />
                                 <span className="sr-only">Rol en bedrijf wijzigen</span>
                               </Button>
                             </DialogTrigger>
                             <DialogContent>
                               <DialogHeader>
                                 <DialogTitle>Gebruiker bewerken: {editingUser?.name}</DialogTitle>
                               </DialogHeader>
                                <div className="space-y-4">
                                   <div>
                                      <Label htmlFor="newRole">Rol wijzigen</Label>
                                      <Select value={newRole} onValueChange={(value: 'super_admin' | 'admin' | 'balie' | 'driver' | 'customer') => setNewRole(value)}>
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {availableRoles.map(role => (
                                            <SelectItem key={role.value} value={role.value}>
                                              {role.label}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                     <Button 
                                       onClick={() => handleChangeRole(editingUser?.id || '', editingUser?.role || '')}
                                       className="w-full mt-2"
                                     >
                                       Rol Wijzigen
                                     </Button>
                                   </div>
                                  {user?.role === 'super_admin' && (
                                    <div>
                                      <Label htmlFor="newCompanyId">Bedrijf wijzigen</Label>
                                      <Select value={newCompanyId} onValueChange={setNewCompanyId}>
                                       <SelectTrigger>
                                         <SelectValue placeholder="Selecteer bedrijf" />
                                       </SelectTrigger>
                                       <SelectContent>
                                         <SelectItem value="">Geen bedrijf</SelectItem>
                                         {companies?.map(company => (
                                           <SelectItem key={company.id} value={company.id}>
                                             {company.name}
                                           </SelectItem>
                                         ))}
                                       </SelectContent>
                                     </Select>
                                     <Button 
                                       onClick={() => handleChangeCompany(editingUser?.id || '')}
                                       className="w-full mt-2"
                                     >
                                       Bedrijf Wijzigen
                                     </Button>
                                   </div>
                                 )}
                               </div>
                             </DialogContent>
                           </Dialog>
                        )}
                        {/* Prevent users from deleting themselves and prevent admins from deleting super_admins */}
                        {approvedUser.id !== user?.id && !(user?.role === 'admin' && approvedUser.role === 'super_admin') && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 touch-manipulation w-full sm:w-auto"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span className="sr-only">Verwijderen</span>
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Gebruiker verwijderen</AlertDialogTitle>
                            <AlertDialogDescription>
                              Weet je zeker dat je <strong>{approvedUser.name}</strong> wilt verwijderen? 
                              Deze actie kan niet ongedaan worden gemaakt.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Annuleren</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteUser(approvedUser.id, approvedUser.name)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Verwijderen
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                         </AlertDialog>
                       )}
                     </div>
                   </div>
                 </div>
               ))}
            </div>
         </CardContent>
       </Card>

       {/* Auth.users cleanup section - only for super admins */}
       {user?.role === 'super_admin' && (
         <Card>
           <CardHeader>
             <CardTitle className="flex items-center gap-2">
               <UserX className="w-5 h-5" />
               Auth.users Opruimen
             </CardTitle>
           </CardHeader>
           <CardContent>
             <div className="space-y-4">
               <div className="text-sm text-gray-600">
                 Gebruik dit om gebruikers te verwijderen uit auth.users die nog bestaan maar geen profiel meer hebben.
               </div>
               <div className="flex gap-2">
                 <Input
                   placeholder="Email adres van gebruiker om te verwijderen uit auth.users"
                   value={cleanupEmail}
                   onChange={(e) => setCleanupEmail(e.target.value)}
                   type="email"
                 />
                 <AlertDialog>
                   <AlertDialogTrigger asChild>
                     <Button 
                       variant="outline" 
                       className="text-red-600 hover:text-red-700 hover:bg-red-50"
                       disabled={!cleanupEmail}
                     >
                       <UserX className="w-4 h-4 mr-2" />
                       Verwijder uit Auth
                     </Button>
                   </AlertDialogTrigger>
                   <AlertDialogContent>
                     <AlertDialogHeader>
                       <AlertDialogTitle>Auth gebruiker verwijderen</AlertDialogTitle>
                       <AlertDialogDescription>
                         Weet je zeker dat je de gebruiker met email <strong>{cleanupEmail}</strong> wilt verwijderen uit auth.users? 
                         Dit verwijdert alleen de authenticatie record, niet het profiel.
                       </AlertDialogDescription>
                     </AlertDialogHeader>
                     <AlertDialogFooter>
                       <AlertDialogCancel>Annuleren</AlertDialogCancel>
                       <AlertDialogAction
                         onClick={() => {
                           handleDeleteAuthUser(cleanupEmail);
                           setCleanupEmail('');
                         }}
                         className="bg-red-600 hover:bg-red-700"
                       >
                         Verwijderen uit Auth
                       </AlertDialogAction>
                     </AlertDialogFooter>
                   </AlertDialogContent>
                 </AlertDialog>
               </div>
             </div>
           </CardContent>
         </Card>
        )}
    </div>
  );
};

export default UserManagement;
