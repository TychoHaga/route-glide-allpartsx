import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Mail, Send, Users, UserCheck, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export const BulkEmailSender = () => {
  const { toast } = useToast();
  const [recipientGroup, setRecipientGroup] = useState<'admins' | 'customers'>('admins');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSendEmail = async () => {
    if (!subject.trim() || !message.trim()) {
      toast({
        title: "Fout",
        description: "Onderwerp en bericht zijn verplicht",
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);

    try {
      const { data, error } = await supabase.functions.invoke('send-bulk-email', {
        body: {
          recipient_group: recipientGroup,
          subject: subject.trim(),
          message: message.trim(),
        }
      });

      if (error) throw error;

      toast({
        title: "Email verzonden",
        description: `${data.emails_sent} email(s) succesvol verzonden naar ${recipientGroup === 'admins' ? 'admins' : 'klanten'}`,
      });

      // Reset form
      setSubject('');
      setMessage('');
    } catch (error) {
      console.error('Error sending bulk email:', error);
      toast({
        title: "Fout",
        description: error instanceof Error ? error.message : "Kon email niet verzenden",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            <CardTitle>Bulk Email Verzenden</CardTitle>
          </div>
          <CardDescription>
            Verstuur emails naar alle admins of alle klant gebruikers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Let op:</strong> Deze email wordt verzonden vanaf no-reply@allpartsroute.com naar alle geselecteerde ontvangers.
              Zorg dat het domein allpartsroute.com gevalideerd is in Resend.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div>
              <Label>Ontvangers</Label>
              <RadioGroup
                value={recipientGroup}
                onValueChange={(value: 'admins' | 'customers') => setRecipientGroup(value)}
                className="mt-2"
              >
                <div className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-accent/50 cursor-pointer">
                  <RadioGroupItem value="admins" id="admins" />
                  <Label htmlFor="admins" className="flex items-center gap-2 cursor-pointer flex-1">
                    <UserCheck className="h-4 w-4" />
                    <div>
                      <div className="font-medium">Alle Admins</div>
                      <div className="text-sm text-muted-foreground">
                        Verstuur naar alle admin en super admin gebruikers
                      </div>
                    </div>
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-accent/50 cursor-pointer">
                  <RadioGroupItem value="customers" id="customers" />
                  <Label htmlFor="customers" className="flex items-center gap-2 cursor-pointer flex-1">
                    <Users className="h-4 w-4" />
                    <div>
                      <div className="font-medium">Alle Klanten</div>
                      <div className="text-sm text-muted-foreground">
                        Verstuur naar alle actieve klant gebruikers
                      </div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Onderwerp *</Label>
              <Input
                id="subject"
                placeholder="Bijv: Nieuwe functies beschikbaar"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={100}
                disabled={isSending}
              />
              <p className="text-sm text-muted-foreground">
                {subject.length}/100 karakters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">Bericht *</Label>
              <Textarea
                id="message"
                placeholder="Schrijf hier uw bericht..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={10}
                maxLength={5000}
                disabled={isSending}
                className="resize-none"
              />
              <p className="text-sm text-muted-foreground">
                {message.length}/5000 karakters
              </p>
            </div>

            <div className="pt-4">
              <Button
                onClick={handleSendEmail}
                disabled={isSending || !subject.trim() || !message.trim()}
                className="w-full"
                size="lg"
              >
                <Send className="h-4 w-4 mr-2" />
                {isSending ? 'Bezig met verzenden...' : 'Email Verzenden'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tips voor effectieve emails</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc list-inside space-y-1">
            <li>Gebruik een duidelijk en relevant onderwerp</li>
            <li>Houd het bericht kort en overzichtelijk</li>
            <li>Vermeld belangrijke updates of wijzigingen vooraan</li>
            <li>Controleer spelling en grammatica voor verzending</li>
            <li>Let op: ontvangers kunnen niet direct antwoorden op deze email</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};