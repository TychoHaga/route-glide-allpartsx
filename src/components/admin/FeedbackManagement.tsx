import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { MessageSquare, Clock, CheckCircle, Mail, Phone, Calendar, Trash2, Reply, Send } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';

interface Feedback {
  id: string;
  name: string;
  email: string;
  phone_number?: string;
  subject: string;
  message: string;
  status: string;
  reply?: string;
  replied_at?: string;
  replied_by?: string;
  created_at: string;
  company_id: string;
  companies?: {
    name: string;
  };
}

const FeedbackManagement = () => {
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const { toast } = useToast();
  const { user } = useSimpleAuth();

  const fetchFeedback = async () => {
    try {
      const { data, error } = await supabase
        .from('feedback')
        .select(`
          *,
          companies (
            name
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFeedback(data || []);
    } catch (error) {
      console.error('Error fetching feedback:', error);
      toast({
        title: 'Fout',
        description: 'Kon feedback niet ophalen.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase
        .from('feedback')
        .update({ status })
        .eq('id', id);

      if (error) throw error;

      setFeedback(prev => 
        prev.map(item => 
          item.id === id ? { ...item, status } : item
        )
      );

      toast({
        title: 'Status bijgewerkt',
        description: `Feedback status is gewijzigd naar ${status === 'completed' ? 'voltooid' : status}.`
      });
    } catch (error) {
      console.error('Error updating status:', error);
      toast({
        title: 'Fout',
        description: 'Kon status niet bijwerken.',
        variant: 'destructive'
      });
    }
  };

  const deleteFeedback = async (id: string) => {
    if (!confirm('Weet je zeker dat je deze feedback wilt verwijderen?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('feedback')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setFeedback(prev => prev.filter(item => item.id !== id));

      toast({
        title: 'Feedback verwijderd',
        description: 'De feedback is succesvol verwijderd.'
      });
    } catch (error) {
      console.error('Error deleting feedback:', error);
      toast({
        title: 'Fout',
        description: 'Kon feedback niet verwijderen.',
        variant: 'destructive'
      });
    }
  };

  const submitReply = async (id: string) => {
    if (!replyText.trim() || !user) return;
    setSubmittingReply(true);
    try {
      const { error } = await supabase
        .from('feedback')
        .update({
          reply: replyText.trim(),
          replied_at: new Date().toISOString(),
          replied_by: user.id,
          status: 'completed'
        })
        .eq('id', id);

      if (error) throw error;

      setFeedback(prev =>
        prev.map(item =>
          item.id === id
            ? { ...item, reply: replyText.trim(), replied_at: new Date().toISOString(), replied_by: user.id, status: 'completed' }
            : item
        )
      );
      setReplyingTo(null);
      setReplyText('');
      toast({ title: 'Antwoord verzonden', description: 'Je antwoord is opgeslagen.' });
    } catch (error) {
      console.error('Error submitting reply:', error);
      toast({ title: 'Fout', description: 'Kon antwoord niet opslaan.', variant: 'destructive' });
    } finally {
      setSubmittingReply(false);
    }
  };

  useEffect(() => {
    fetchFeedback();

    // Set up real-time subscription
    const channel = supabase
      .channel(`feedback-${user?.company_id || 'global'}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'feedback'
        },
        () => {
          fetchFeedback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />In behandeling</Badge>;
      case 'completed':
        return <Badge variant="default"><CheckCircle className="w-3 h-3 mr-1" />Voltooid</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-bold">Feedback Beheer</h2>
        </div>
        <Badge variant="outline">{feedback.length} berichten</Badge>
      </div>

      {feedback.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Geen feedback ontvangen</h3>
            <p className="text-muted-foreground">Er zijn nog geen vragen of opmerkingen ingediend.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {feedback.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{item.subject}</CardTitle>
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <span className="font-medium">{item.name}</span>
                      <span>•</span>
                      <span>{item.companies?.name}</span>
                      <span>•</span>
                      <div className="flex items-center">
                        <Calendar className="w-3 h-3 mr-1" />
                        {formatDistanceToNow(new Date(item.created_at), { 
                          addSuffix: true, 
                          locale: nl 
                        })}
                      </div>
                    </div>
                  </div>
                  {getStatusBadge(item.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <p className="whitespace-pre-wrap">{item.message}</p>
                </div>
                
                <div className="flex items-center space-x-6 text-sm">
                  <div className="flex items-center text-muted-foreground">
                    <Mail className="w-4 h-4 mr-2" />
                    <a href={`mailto:${item.email}`} className="hover:text-primary">
                      {item.email}
                    </a>
                  </div>
                  {item.phone_number && (
                    <div className="flex items-center text-muted-foreground">
                      <Phone className="w-4 h-4 mr-2" />
                      <a href={`tel:${item.phone_number}`} className="hover:text-primary">
                        {item.phone_number}
                      </a>
                    </div>
                  )}
                </div>

                {/* Existing reply */}
                {item.reply && (
                  <div className="bg-primary/10 border border-primary/20 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Reply className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium text-primary">Antwoord</span>
                      {item.replied_at && (
                        <span className="text-xs text-muted-foreground">
                          — {formatDistanceToNow(new Date(item.replied_at), { addSuffix: true, locale: nl })}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{item.reply}</p>
                  </div>
                )}

                {/* Reply form */}
                {replyingTo === item.id && (
                  <div className="space-y-3 border border-border p-4 rounded-lg">
                    <Textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Schrijf je antwoord..."
                      className="min-h-[100px]"
                    />
                    <div className="flex space-x-2">
                      <Button size="sm" onClick={() => submitReply(item.id)} disabled={submittingReply || !replyText.trim()}>
                        <Send className="w-4 h-4 mr-2" />
                        {submittingReply ? 'Verzenden...' : 'Antwoord verzenden'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setReplyingTo(null); setReplyText(''); }}>
                        Annuleren
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex space-x-2 pt-2">
                  {replyingTo !== item.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setReplyingTo(item.id); setReplyText(item.reply || ''); }}
                    >
                      <Reply className="w-4 h-4 mr-2" />
                      {item.reply ? 'Antwoord bewerken' : 'Beantwoorden'}
                    </Button>
                  )}
                  {item.status === 'pending' && (
                    <Button
                      size="sm"
                      onClick={() => updateStatus(item.id, 'completed')}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Markeer als voltooid
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteFeedback(item.id)}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Verwijderen
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeedbackManagement;