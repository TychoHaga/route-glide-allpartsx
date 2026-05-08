import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Megaphone, Plus, Trash2, AlertTriangle, Info, AlertCircle, Truck, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { getErrorMessage } from '@/utils/logger';

interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: string;
  is_active: boolean;
  starts_at: string;
  expires_at: string | null;
  target_audience: string;
  created_at: string;
}

const AnnouncementManagement: React.FC = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('info');
  const [targetAudience, setTargetAudience] = useState('drivers');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAnnouncements = async () => {
    if (!user?.company_id) return;
    const { data, error } = await supabase
      .from('driver_announcements')
      .select('*')
      .eq('company_id', user.company_id)
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Error fetching announcements:', error);
    } else {
      setAnnouncements(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAnnouncements();
  }, [user?.company_id]);

  const handleCreate = async () => {
    if (!user?.company_id || !title.trim() || !message.trim()) return;
    setSaving(true);
    try {
      const insertData: any = {
        company_id: user.company_id,
        created_by: user.id,
        title: title.trim(),
        message: message.trim(),
        priority,
        target_audience: targetAudience,
      };
      if (startsAt) insertData.starts_at = new Date(startsAt).toISOString();
      if (expiresAt) insertData.expires_at = new Date(expiresAt).toISOString();

      const { error } = await supabase.from('driver_announcements').insert(insertData);
      if (error) throw error;

      const audienceLabel = targetAudience === 'drivers' ? 'chauffeurs' : targetAudience === 'customers' ? 'klanten' : 'iedereen';
      toast({ title: 'Melding aangemaakt', description: `De melding is zichtbaar voor ${audienceLabel}.` });
      setTitle('');
      setMessage('');
      setPriority('info');
      setTargetAudience('drivers');
      setStartsAt('');
      setExpiresAt('');
      setShowForm(false);
      fetchAnnouncements();
    } catch (error: unknown) {
      toast({ title: 'Fout', description: getErrorMessage(error), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, currentActive: boolean) => {
    const { error } = await supabase
      .from('driver_announcements')
      .update({ is_active: !currentActive })
      .eq('id', id);
    if (error) {
      toast({ title: 'Fout', description: getErrorMessage(error), variant: 'destructive' });
    } else {
      fetchAnnouncements();
    }
  };

  const deleteAnnouncement = async (id: string) => {
    const { error } = await supabase.from('driver_announcements').delete().eq('id', id);
    if (error) {
      toast({ title: 'Fout', description: getErrorMessage(error), variant: 'destructive' });
    } else {
      toast({ title: 'Verwijderd' });
      fetchAnnouncements();
    }
  };

  const getPriorityIcon = (p: string) => {
    switch (p) {
      case 'urgent': return <AlertCircle className="h-4 w-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case 'urgent': return <Badge variant="destructive">Urgent</Badge>;
      case 'warning': return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">Waarschuwing</Badge>;
      default: return <Badge variant="secondary">Info</Badge>;
    }
  };

  const getAudienceBadge = (audience: string) => {
    switch (audience) {
      case 'customers': return <Badge variant="outline" className="text-[10px] gap-1"><Users className="h-3 w-3" />Klanten</Badge>;
      case 'all': return <Badge variant="outline" className="text-[10px] gap-1"><Megaphone className="h-3 w-3" />Iedereen</Badge>;
      default: return <Badge variant="outline" className="text-[10px] gap-1"><Truck className="h-3 w-3" />Chauffeurs</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Mededelingen</h2>
        </div>
        <Button onClick={() => setShowForm(!showForm)} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          Nieuwe melding
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div>
              <Label>Titel</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Bijv. Let op: flitser A12" />
            </div>
            <div>
              <Label>Bericht</Label>
              <Textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Beschrijving van de melding..." rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Doelgroep</Label>
                <Select value={targetAudience} onValueChange={setTargetAudience}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="drivers">
                      <span className="flex items-center gap-2"><Truck className="h-4 w-4" /> Chauffeurs</span>
                    </SelectItem>
                    <SelectItem value="customers">
                      <span className="flex items-center gap-2"><Users className="h-4 w-4" /> Klanten</span>
                    </SelectItem>
                    <SelectItem value="all">
                      <span className="flex items-center gap-2"><Megaphone className="h-4 w-4" /> Iedereen</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Prioriteit</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="info">Info</SelectItem>
                    <SelectItem value="warning">Waarschuwing</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Zichtbaar vanaf</Label>
                <Input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} />
              </div>
              <div>
                <Label>Verloopt op</Label>
                <Input type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreate} disabled={saving || !title.trim() || !message.trim()}>
                {saving ? 'Opslaan...' : 'Aanmaken'}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>Annuleren</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="text-muted-foreground text-sm">Laden...</div>
      ) : announcements.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Geen mededelingen. Maak een melding aan voor chauffeurs of klanten.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map(a => (
            <Card key={a.id} className={!a.is_active ? 'opacity-50' : ''}>
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    {getPriorityIcon(a.priority)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{a.title}</span>
                        {getPriorityBadge(a.priority)}
                        {getAudienceBadge(a.target_audience)}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{a.message}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span>Vanaf: {format(new Date(a.starts_at), 'dd MMM yyyy HH:mm', { locale: nl })}</span>
                        {a.expires_at && (
                          <span>Tot: {format(new Date(a.expires_at), 'dd MMM yyyy HH:mm', { locale: nl })}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Switch checked={a.is_active} onCheckedChange={() => toggleActive(a.id, a.is_active)} />
                    <Button variant="ghost" size="icon" onClick={() => deleteAnnouncement(a.id)} className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default AnnouncementManagement;
