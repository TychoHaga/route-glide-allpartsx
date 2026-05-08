import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { MessageSquare, Send, Reply, Clock, CheckCircle, Calendar } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';

const feedbackSchema = z.object({
  name: z.string().min(1, 'Naam is verplicht'),
  email: z.string().email('Ongeldig e-mailadres').min(1, 'E-mail is verplicht'),
  phone_number: z.string().optional(),
  subject: z.string().min(1, 'Onderwerp is verplicht'),
  message: z.string().min(10, 'Bericht moet minimaal 10 karakters zijn')
});

type FeedbackFormData = z.infer<typeof feedbackSchema>;

const FeedbackForm = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [myFeedback, setMyFeedback] = useState<any[]>([]);

  const fetchMyFeedback = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('feedback')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setMyFeedback(data || []);
  };

  useEffect(() => {
    fetchMyFeedback();
  }, [user]);

  const form = useForm<FeedbackFormData>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      phone_number: '',
      subject: '',
      message: ''
    }
  });

  const onSubmit = async (data: FeedbackFormData) => {
    if (!user?.company_id) {
      toast({
        title: 'Fout',
        description: 'Geen bedrijf gekoppeld aan je account',
        variant: 'destructive'
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from('feedback')
        .insert({
          company_id: user.company_id,
          user_id: user.id,
          name: data.name,
          email: data.email,
          phone_number: data.phone_number || null,
          subject: data.subject,
          message: data.message
        });

      if (error) throw error;

      toast({
        title: 'Feedback verzonden',
        description: 'Je vraag/opmerking is succesvol verzonden naar AllParts Route.'
      });

      form.reset({
        name: user?.name || '',
        email: user?.email || '',
        phone_number: '',
        subject: '',
        message: ''
      });
      fetchMyFeedback();
    } catch (error) {
      console.error('Error submitting feedback:', error);
      toast({
        title: 'Fout',
        description: 'Er is een fout opgetreden bij het verzenden van je feedback.',
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-2">
        <MessageSquare className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Feedback & Vragen</h2>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Stuur een vraag of opmerking naar AllParts Route</CardTitle>
          <p className="text-sm text-muted-foreground">
            Heb je vragen, suggesties of opmerkingen? Stuur ze hieronder door en we nemen contact met je op.
          </p>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Naam *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Je volledige naam" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>E-mail *</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" placeholder="je@email.com" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="phone_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefoonnummer (optioneel)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="06-12345678" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Onderwerp *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Korte beschrijving van je vraag" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bericht *</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Beschrijf hier je vraag, opmerking of suggestie in detail..."
                        className="min-h-[120px]"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={isSubmitting} className="w-full md:w-auto">
                <Send className="w-4 h-4 mr-2" />
                {isSubmitting ? 'Versturen...' : 'Feedback Versturen'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Mijn ingediende feedback */}
      {myFeedback.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Mijn ingediende feedback</h3>
          {myFeedback.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-base">{item.subject}</CardTitle>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true, locale: nl })}
                    </div>
                  </div>
                  <Badge variant={item.status === 'completed' ? 'default' : 'secondary'}>
                    {item.status === 'completed' ? (
                      <><CheckCircle className="w-3 h-3 mr-1" />Beantwoord</>
                    ) : (
                      <><Clock className="w-3 h-3 mr-1" />In behandeling</>
                    )}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{item.message}</p>
                {item.reply && (
                  <div className="bg-primary/10 border border-primary/20 p-3 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <Reply className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium text-primary">Antwoord van AllParts Route</span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{item.reply}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeedbackForm;