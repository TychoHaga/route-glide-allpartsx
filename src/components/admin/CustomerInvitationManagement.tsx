import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Mail, Loader2, Trash2, Copy, Edit } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { getErrorMessage } from '@/utils/logger';

interface CustomerInvitation {
  id: string;
  customer_id: string;
  email: string;
  token: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expires_at: string;
  created_at: string;
  customers: {
    name: string;
    customer_number: string;
  };
}

interface CustomerUser {
  id: string;
  user_id: string | null;
  customer_id: string;
  email: string;
  phone_number: string | null;
  is_active: boolean;
  created_at: string;
  last_seen_at: string | null;
  customers: {
    name: string;
    customer_number: string;
  };
}

export const CustomerInvitationManagement = () => {
  const { customers } = useSupabaseData();
  const [invitations, setInvitations] = useState<CustomerInvitation[]>([]);
  const [customerUsers, setCustomerUsers] = useState<CustomerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [editingUser, setEditingUser] = useState<CustomerUser | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadInvitations();
    loadCustomerUsers();
  }, []);

  const loadInvitations = async () => {
    try {
      const { data, error } = await supabase
        .from('customer_invitations')
        .select(`
          *,
          customers (
            name,
            customer_number
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInvitations((data || []) as CustomerInvitation[]);
    } catch (error) {
      console.error('Error loading invitations:', error);
      toast.error('Fout bij laden uitnodigingen');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomerUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('customer_users')
        .select(`
          *,
          customers (
            name,
            customer_number
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCustomerUsers((data || []) as CustomerUser[]);
    } catch (error) {
      console.error('Error loading customer users:', error);
      toast.error('Fout bij laden klantaccounts');
    }
  };

  const handleInvite = async () => {
    if (!selectedCustomerId || !email) {
      toast.error('Selecteer een klant en vul een e-mailadres in');
      return;
    }

    setInviting(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-customer-invitation', {
        body: {
          customer_id: selectedCustomerId,
          email,
        },
      });

      if (error) throw error;

      toast.success('Uitnodiging verzonden!');
      setEmail('');
      setSelectedCustomerId('');
      loadInvitations();
    } catch (error: unknown) {
      console.error('Error creating invitation:', error);
      toast.error(getErrorMessage(error) || 'Fout bij versturen uitnodiging');
    } finally {
      setInviting(false);
    }
  };

  const handleCopyLink = (token: string) => {
    const invitationUrl = `${window.location.origin}/customer-invitation/${token}`;
    navigator.clipboard.writeText(invitationUrl);
    toast.success('Uitnodigingslink gekopieerd!');
  };

  const handleRevoke = async (invitationId: string) => {
    try {
      const { error } = await supabase
        .from('customer_invitations')
        .update({ status: 'revoked' })
        .eq('id', invitationId);

      if (error) throw error;

      toast.success('Uitnodiging ingetrokken');
      loadInvitations();
    } catch (error) {
      console.error('Error revoking invitation:', error);
      toast.error('Fout bij intrekken uitnodiging');
    }
  };

  const handleEditUser = (user: CustomerUser) => {
    setEditingUser(user);
    setEditEmail(user.email);
    setEditPhone(user.phone_number || '');
  };

  const handleSaveUser = async () => {
    if (!editingUser) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('customer_users')
        .update({
          email: editEmail,
          phone_number: editPhone || null,
        })
        .eq('id', editingUser.id);

      if (error) throw error;

      toast.success('Klantaccount bijgewerkt');
      setEditingUser(null);
      loadCustomerUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Fout bij bijwerken klantaccount');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUserId) return;

    try {
      const { error } = await supabase
        .from('customer_users')
        .delete()
        .eq('id', deletingUserId);

      if (error) throw error;

      toast.success('Klantaccount verwijderd');
      setDeletingUserId(null);
      loadCustomerUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error('Fout bij verwijderen klantaccount');
    }
  };

  const getStatusBadge = (status: string, expiresAt: string) => {
    const isExpired = new Date(expiresAt) < new Date();
    
    if (isExpired && status === 'pending') {
      return <Badge variant="secondary">Verlopen</Badge>;
    }

    switch (status) {
      case 'accepted':
        return <Badge className="bg-success text-success-foreground">Geaccepteerd</Badge>;
      case 'pending':
        return <Badge className="bg-primary text-primary-foreground">In afwachting</Badge>;
      case 'revoked':
        return <Badge variant="destructive">Ingetrokken</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Klant Uitnodigen</CardTitle>
          <CardDescription>
            Nodig klanten uit om hun leveringen te volgen
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="customer-select">Selecteer Klant</Label>
              <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                <SelectTrigger id="customer-select">
                  <SelectValue placeholder="Kies een klant..." />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.name} ({customer.customer_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email-input">E-mailadres</Label>
              <div className="flex gap-2">
                <Input
                  id="email-input"
                  type="email"
                  placeholder="klant@voorbeeld.nl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button onClick={handleInvite} disabled={inviting}>
                  {inviting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Mail className="h-4 w-4 mr-2" />
                      Uitnodigen
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Uitnodigingen</CardTitle>
          <CardDescription>Beheer verzonden uitnodigingen</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : invitations.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Nog geen uitnodigingen verzonden
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Klant</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Verzonden</TableHead>
                    <TableHead>Verloopt</TableHead>
                    <TableHead className="text-right">Acties</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableCell className="font-medium">
                        {invitation.customers.name}
                        <div className="text-xs text-muted-foreground">
                          {invitation.customers.customer_number}
                        </div>
                      </TableCell>
                      <TableCell>{invitation.email}</TableCell>
                      <TableCell>
                        {getStatusBadge(invitation.status, invitation.expires_at)}
                      </TableCell>
                      <TableCell>
                        {format(new Date(invitation.created_at), 'dd MMM yyyy', { locale: nl })}
                      </TableCell>
                      <TableCell>
                        {format(new Date(invitation.expires_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {invitation.status === 'pending' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopyLink(invitation.token)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRevoke(invitation.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Klantaccounts</CardTitle>
          <CardDescription>Beheer bestaande klantaccounts</CardDescription>
        </CardHeader>
        <CardContent>
          {customerUsers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Nog geen klantaccounts aangemaakt
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Klant</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Telefoon</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Aangemaakt</TableHead>
                    <TableHead>Laatst gezien</TableHead>
                    <TableHead className="text-right">Acties</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customerUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        {user.customers.name}
                        <div className="text-xs text-muted-foreground">
                          {user.customers.customer_number}
                        </div>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.phone_number || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={user.is_active ? 'default' : 'secondary'}>
                          {user.is_active ? 'Actief' : 'Inactief'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {format(new Date(user.created_at), 'dd MMM yyyy', { locale: nl })}
                      </TableCell>
                      <TableCell>
                        {user.last_seen_at
                          ? format(new Date(user.last_seen_at), 'dd MMM yyyy HH:mm', { locale: nl })
                          : 'Nooit'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditUser(user)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingUserId(user.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Klantaccount Bewerken</DialogTitle>
            <DialogDescription>
              Wijzig de gegevens van het klantaccount
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-email">E-mailadres</Label>
              <Input
                id="edit-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Telefoonnummer</Label>
              <Input
                id="edit-phone"
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Optioneel"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingUser(null)}>
                Annuleren
              </Button>
              <Button onClick={handleSaveUser} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Opslaan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingUserId} onOpenChange={(open) => !open && setDeletingUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Weet je het zeker?</AlertDialogTitle>
            <AlertDialogDescription>
              Deze actie kan niet ongedaan worden gemaakt. Het klantaccount wordt permanent verwijderd.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser}>
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
