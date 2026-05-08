import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Building2, Check, X, Eye, Calendar, User, Mail, Phone, MapPin } from 'lucide-react';

interface CompanyRegistration {
  id: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone?: string;
  company_address?: string;
  number_of_drivers?: number;
  additional_info?: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  processed_by?: string;
  processed_at?: string;
  rejection_reason?: string;
}

export const CompanyRegistrationManagement = () => {
  const [registrations, setRegistrations] = useState<CompanyRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRegistration, setSelectedRegistration] = useState<CompanyRegistration | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const { toast } = useToast();

  const fetchRegistrations = async () => {
    try {
      const { data, error } = await supabase
        .from('company_registrations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRegistrations((data || []).map(item => ({
        ...item,
        status: item.status as 'pending' | 'approved' | 'rejected'
      })));
    } catch (error) {
      console.error('Error fetching registrations:', error);
      toast({
        title: "Fout bij laden",
        description: "Kan bedrijfsaanmeldingen niet laden",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  const handleApprove = async (registration: CompanyRegistration) => {
    try {
      // First create the company
      const { data: companyData, error: companyError } = await supabase
        .from('companies')
        .insert({
          name: registration.company_name,
          address: registration.company_address,
          contact_email: registration.contact_email,
          contact_phone: registration.contact_phone,
        })
        .select()
        .single();

      if (companyError) throw companyError;

      // Create admin user using the create-user edge function
      const { error: userError } = await supabase.functions.invoke('create-user', {
        body: {
          email: registration.contact_email,
          name: registration.contact_name,
          role: 'admin',
          company_id: companyData.id,
          approved: true,
        },
      });

      if (userError) throw userError;

      // Update registration status
      const { error: updateError } = await supabase
        .from('company_registrations')
        .update({
          status: 'approved',
          processed_at: new Date().toISOString(),
        })
        .eq('id', registration.id);

      if (updateError) throw updateError;

      toast({
        title: "Aanmelding goedgekeurd",
        description: `Bedrijf ${registration.company_name} is aangemaakt en een admin account is verzonden naar ${registration.contact_email}`,
      });

      fetchRegistrations();
    } catch (error) {
      console.error('Error approving registration:', error);
      toast({
        title: "Fout bij goedkeuren",
        description: "Kon bedrijfsaanmelding niet goedkeuren",
        variant: "destructive",
      });
    }
  };

  const handleReject = async (registration: CompanyRegistration) => {
    if (!rejectionReason.trim()) {
      toast({
        title: "Reden vereist",
        description: "Geef een reden op voor de afwijzing",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('company_registrations')
        .update({
          status: 'rejected',
          processed_at: new Date().toISOString(),
          rejection_reason: rejectionReason,
        })
        .eq('id', registration.id);

      if (error) throw error;

      toast({
        title: "Aanmelding afgewezen",
        description: `Bedrijfsaanmelding voor ${registration.company_name} is afgewezen`,
      });

      setRejectionReason('');
      setSelectedRegistration(null);
      fetchRegistrations();
    } catch (error) {
      console.error('Error rejecting registration:', error);
      toast({
        title: "Fout bij afwijzen",
        description: "Kon bedrijfsaanmelding niet afwijzen",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">In behandeling</Badge>;
      case 'approved':
        return <Badge variant="default">Goedgekeurd</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Afgewezen</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Bedrijfsaanmeldingen</h2>
          <p className="text-muted-foreground">Beheer nieuwe bedrijfsregistraties</p>
        </div>
        <Button onClick={fetchRegistrations} variant="outline">
          Vernieuwen
        </Button>
      </div>

      <div className="grid gap-4">
        {registrations.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center h-64">
              <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">Geen aanmeldingen</h3>
              <p className="text-muted-foreground text-center">
                Er zijn momenteel geen bedrijfsaanmeldingen om te beoordelen.
              </p>
            </CardContent>
          </Card>
        ) : (
          registrations.map((registration) => (
            <Card key={registration.id}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                      <Building2 className="h-5 w-5" />
                      {registration.company_name}
                    </h3>
                    <p className="text-muted-foreground flex items-center gap-1 mt-1">
                      <Calendar className="h-4 w-4" />
                      {new Date(registration.created_at).toLocaleDateString('nl-NL')}
                    </p>
                  </div>
                  {getStatusBadge(registration.status)}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Contactpersoon</p>
                    <p className="flex items-center gap-1">
                      <User className="h-4 w-4" />
                      {registration.contact_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="flex items-center gap-1">
                      <Mail className="h-4 w-4" />
                      {registration.contact_email}
                    </p>
                  </div>
                  {registration.contact_phone && (
                    <div>
                      <p className="text-sm text-muted-foreground">Telefoon</p>
                      <p className="flex items-center gap-1">
                        <Phone className="h-4 w-4" />
                        {registration.contact_phone}
                      </p>
                    </div>
                  )}
                  {registration.company_address && (
                    <div>
                      <p className="text-sm text-muted-foreground">Adres</p>
                      <p className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        {registration.company_address}
                      </p>
                    </div>
                  )}
                  {registration.number_of_drivers && (
                    <div>
                      <p className="text-sm text-muted-foreground">Aantal chauffeurs</p>
                      <p>{registration.number_of_drivers}</p>
                    </div>
                  )}
                </div>

                {registration.additional_info && (
                  <div className="mb-4">
                    <p className="text-sm text-muted-foreground mb-1">Aanvullende informatie</p>
                    <p className="text-sm bg-muted p-3 rounded-md">
                      {registration.additional_info}
                    </p>
                  </div>
                )}

                {registration.status === 'rejected' && registration.rejection_reason && (
                  <div className="mb-4">
                    <p className="text-sm text-muted-foreground mb-1">Afwijzingsreden</p>
                    <p className="text-sm bg-destructive/10 p-3 rounded-md text-destructive">
                      {registration.rejection_reason}
                    </p>
                  </div>
                )}

                {registration.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleApprove(registration)}
                      className="flex items-center gap-2"
                    >
                      <Check className="h-4 w-4" />
                      Goedkeuren
                    </Button>

                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="destructive" className="flex items-center gap-2">
                          <X className="h-4 w-4" />
                          Afwijzen
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Aanmelding afwijzen</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                          <p>Waarom wijs je de aanmelding van {registration.company_name} af?</p>
                          <Textarea
                            placeholder="Geef een reden voor de afwijzing..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <Button
                              onClick={() => handleReject(registration)}
                              variant="destructive"
                            >
                              Afwijzen
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => setRejectionReason('')}
                            >
                              Annuleren
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}

                {registration.status !== 'pending' && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="flex items-center gap-2">
                        <Eye className="h-4 w-4" />
                        Details bekijken
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Registratie details</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <p className="font-semibold">Status: {getStatusBadge(registration.status)}</p>
                          {registration.processed_at && (
                            <p className="text-sm text-muted-foreground">
                              Verwerkt op: {new Date(registration.processed_at).toLocaleString('nl-NL')}
                            </p>
                          )}
                        </div>
                        {registration.status === 'approved' && (
                          <div className="p-4 bg-green-500/10 dark:bg-green-500/20 rounded-md">
                            <p className="text-green-700 dark:text-green-400">
                              ✅ Bedrijf is succesvol aangemaakt en admin account is verzonden naar {registration.contact_email}
                            </p>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};