import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useTimeTracking } from '@/hooks/useTimeTracking';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { supabase } from '@/integrations/supabase/client';
import { Clock, Calendar, User, CheckCircle, XCircle, Timer, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface UserProfile {
  id: string;
  name: string;
  email: string;
}

interface TimeEntryManagementProps {
  companyId?: string;
}

const TimeEntryManagement: React.FC<TimeEntryManagementProps> = ({ companyId }) => {
  const { user } = useSimpleAuth();
  const { routes } = useSupabaseData();
  const targetCompanyId = companyId || user?.company_id;
  const { timeEntries, loadTimeEntries, approveTimeEntry, loading } = useTimeTracking(companyId);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Load users from profiles table
  useEffect(() => {
    const loadUsers = async () => {
      if (!targetCompanyId) return;

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, name, email')
          .eq('company_id', targetCompanyId);

        if (error) throw error;
        setUsers(data || []);
      } catch (error) {
        console.error('Error loading users:', error);
      }
    };

    loadUsers();
  }, [targetCompanyId]);

  useEffect(() => {
    loadTimeEntries(startDate, endDate);
  }, [startDate, endDate]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge variant="secondary">Actief</Badge>;
      case 'completed':
        return <Badge variant="outline">Voltooid</Badge>;
      case 'approved':
        return <Badge variant="default">Goedgekeurd</Badge>;
      case 'paid':
        return <Badge variant="secondary">Betaald</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const calculateDuration = (startTime: string, endTime?: string) => {
    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : new Date();
    const diffMs = end.getTime() - start.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${diffHours}u ${diffMinutes}m`;
  };

  const calculatePaidHours = (entry: any) => {
    if (!entry.end_time) return 'N/A';
    
    const start = new Date(entry.start_time);
    const end = new Date(entry.end_time);
    const totalMinutes = (end.getTime() - start.getTime()) / (1000 * 60);
    const workMinutes = totalMinutes - (entry.break_duration_minutes || 0);
    const hours = Math.floor(workMinutes / 60);
    const minutes = Math.round(workMinutes % 60);
    
    return `${hours}u ${minutes}m`;
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(20);
    doc.text('Tijdregistratie Overzicht', 14, 22);
    
    doc.setFontSize(12);
    doc.text(`Periode: ${format(new Date(startDate), 'dd-MM-yyyy', { locale: nl })} t/m ${format(new Date(endDate), 'dd-MM-yyyy', { locale: nl })}`, 14, 32);
    doc.text(`Gegenereerd op: ${format(new Date(), 'dd-MM-yyyy HH:mm', { locale: nl })}`, 14, 40);

    // Prepare table data
    const tableData = timeEntries
      .filter(entry => entry.status !== 'active')
      .map(entry => {
        const entryUser = users?.find(u => u.id === entry.user_id);
        const entryRoute = routes?.find(r => r.id === entry.route_id);
        const start = new Date(entry.start_time);
        const end = entry.end_time ? new Date(entry.end_time) : null;
        const totalMinutes = end ? (end.getTime() - start.getTime()) / (1000 * 60) : 0;
        const workMinutes = totalMinutes - (entry.break_duration_minutes || 0);
        const workHours = (workMinutes / 60).toFixed(2);

        return [
          entryUser?.name || 'Onbekend',
          format(start, 'dd-MM-yyyy', { locale: nl }),
          format(start, 'HH:mm', { locale: nl }),
          end ? format(end, 'HH:mm', { locale: nl }) : '-',
          entry.break_duration_minutes || 0,
          workHours,
          entryRoute?.name || '-',
          entry.status === 'approved' ? 'Ja' : 'Nee'
        ];
      });

    // Create table
    autoTable(doc, {
      startY: 50,
      head: [['Chauffeur', 'Datum', 'Start', 'Eind', 'Pauze (min)', 'Werk (uur)', 'Route', 'Goedgekeurd']],
      body: tableData,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [66, 139, 202] },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 20 },
        2: { cellWidth: 15 },
        3: { cellWidth: 15 },
        4: { cellWidth: 18 },
        5: { cellWidth: 18 },
        6: { cellWidth: 30 },
        7: { cellWidth: 20 }
      }
    });

    // Calculate totals
    const totalWorkHours = tableData.reduce((sum, row) => sum + parseFloat(row[5] as string), 0);
    const approvedEntries = tableData.filter(row => row[7] === 'Ja');
    const totalApprovedHours = approvedEntries.reduce((sum, row) => sum + parseFloat(row[5] as string), 0);

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.text(`Totaal gewerkte uren: ${totalWorkHours.toFixed(2)}`, 14, finalY);
    doc.text(`Goedgekeurde uren: ${totalApprovedHours.toFixed(2)}`, 14, finalY + 8);

    // Save the PDF
    const filename = `tijdregistratie_${format(new Date(startDate), 'ddMMyyyy')}_${format(new Date(endDate), 'ddMMyyyy')}.pdf`;
    doc.save(filename);
  };

  if (!user || !['admin', 'super_admin'].includes(user.role)) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Je hebt geen toegang tot deze functie.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-2">
        <Clock className="h-5 w-5" />
        <h2 className="text-2xl font-bold">Tijdregistratie Overzicht</h2>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Calendar className="h-5 w-5" />
            <span>Filter Periode</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="space-y-2">
              <label htmlFor="start_date" className="text-sm font-medium">Van</label>
              <Input
                id="start_date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="end_date" className="text-sm font-medium">Tot</label>
              <Input
                id="end_date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <Button 
              onClick={() => loadTimeEntries(startDate, endDate)}
              disabled={loading}
            >
              {loading ? 'Laden...' : 'Filter'}
            </Button>
            <Button 
              onClick={exportToPDF}
              variant="outline"
              disabled={timeEntries.length === 0}
              className="flex items-center space-x-2"
            >
              <FileDown className="h-4 w-4" />
              <span>Exporteer PDF</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Time Entries List */}
      <Card>
        <CardHeader>
          <CardTitle>Tijdregistraties</CardTitle>
          <CardDescription>
            Overzicht van alle tijdregistraties in de geselecteerde periode
          </CardDescription>
        </CardHeader>
        <CardContent>
          {timeEntries.length === 0 ? (
            <div className="text-center py-8">
              <Timer className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Geen tijdregistraties gevonden voor de geselecteerde periode
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {timeEntries.map(entry => {
                const entryUser = users?.find(u => u.id === entry.user_id);
                const entryRoute = routes?.find(r => r.id === entry.route_id);
                
                return (
                  <div key={entry.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <User className="h-4 w-4" />
                        <span className="font-medium">
                          {entryUser?.name || 'Onbekende gebruiker'}
                        </span>
                        {getStatusBadge(entry.status)}
                        {entry.is_overtime && <Badge variant="outline">Overuren</Badge>}
                        {entry.is_weekend && <Badge variant="outline">Weekend</Badge>}
                      </div>
                      
                      {entry.status === 'completed' && (
                        <Button
                          size="sm"
                          onClick={() => approveTimeEntry(entry.id)}
                          disabled={loading}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Goedkeuren
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="font-medium text-muted-foreground">Datum & Tijd</p>
                        <p>{format(new Date(entry.start_time), 'dd MMM yyyy', { locale: nl })}</p>
                        <p>
                          {format(new Date(entry.start_time), 'HH:mm', { locale: nl })} - {' '}
                          {entry.end_time 
                            ? format(new Date(entry.end_time), 'HH:mm', { locale: nl })
                            : 'Actief'
                          }
                        </p>
                      </div>

                      <div>
                        <p className="font-medium text-muted-foreground">Duur</p>
                        <p>Totaal: {calculateDuration(entry.start_time, entry.end_time)}</p>
                        <p>Betaald: {calculatePaidHours(entry)}</p>
                        {entry.break_duration_minutes > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Pauze: {entry.break_duration_minutes}m
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="font-medium text-muted-foreground">Details</p>
                        {entryRoute && (
                          <p>Route: {entryRoute.name}</p>
                        )}
                        {entry.hourly_rate && (
                          <p>Tarief: €{entry.hourly_rate}/uur</p>
                        )}
                      </div>
                    </div>

                    {entry.notes && (
                      <div className="text-sm">
                        <p className="font-medium text-muted-foreground">Notities</p>
                        <p className="text-muted-foreground">{entry.notes}</p>
                      </div>
                    )}

                    {entry.approved_by && entry.approved_at && (
                      <div className="text-xs text-muted-foreground">
                        Goedgekeurd op {format(new Date(entry.approved_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TimeEntryManagement;