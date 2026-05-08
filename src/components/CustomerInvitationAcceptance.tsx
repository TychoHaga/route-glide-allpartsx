import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

const PASSWORD_REQUIREMENTS_TEXT = 'Gebruik minimaal 8 karakters met minstens één hoofdletter, één kleine letter en één cijfer.';

const isStrongPassword = (value: string) => {
  return value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value);
};

const getEdgeFunctionErrorMessage = async (error: unknown) => {
  const response =
    typeof error === 'object' && error !== null && 'context' in error
      ? (error as { context?: unknown }).context
      : null;

  if (response instanceof Response) {
    try {
      const body = await response.clone().json();

      if (typeof body?.error === 'string' && body.error.trim().length > 0) {
        return body.error;
      }
    } catch {
      // Fall back to generic handling below
    }
  }

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;

    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
  }

  return 'Er is een fout opgetreden bij het accepteren van de uitnodiging';
};

interface Invitation {
  id: string;
  email: string;
  customer_id: string;
  company_id: string;
  status: string;
  expires_at: string;
  customers: {
    name: string;
  };
}

export default function CustomerInvitationAcceptance() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (token) {
      loadInvitation();
    }
  }, [token]);

  const loadInvitation = async () => {
    try {
      setLoading(true);
      setError(null);

      // Use secure RPC function instead of direct table query
      const { data, error: fetchError } = await supabase
        .rpc('lookup_invitation_by_token', { _token: token! });

      if (fetchError || !data || data.length === 0) {
        setError('Deze uitnodiging is ongeldig of al gebruikt');
        return;
      }

      const inv = data[0];
      setInvitation({
        id: inv.id,
        email: inv.email,
        customer_id: inv.customer_id,
        company_id: inv.company_id,
        status: inv.status,
        expires_at: inv.expires_at,
        customers: { name: inv.customer_name || '' },
      });
    } catch (err) {
      console.error('Error loading invitation:', err);
      setError('Er is een fout opgetreden bij het laden van de uitnodiging');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!password || !confirmPassword) {
      toast({
        title: 'Validatiefout',
        description: 'Vul beide wachtwoordvelden in',
        variant: 'destructive',
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: 'Validatiefout',
        description: 'Wachtwoorden komen niet overeen',
        variant: 'destructive',
      });
      return;
    }

    if (!isStrongPassword(password)) {
      toast({
        title: 'Validatiefout',
        description: PASSWORD_REQUIREMENTS_TEXT,
        variant: 'destructive',
      });
      return;
    }

    try {
      setAccepting(true);

      // Call edge function to accept invitation
      const { data, error: functionError } = await supabase.functions.invoke('accept-customer-invitation', {
        body: { token, password }
      });

      if (functionError) {
        toast({
          title: 'Fout',
          description: await getEdgeFunctionErrorMessage(functionError),
          variant: 'destructive',
        });
        return;
      }

      if (data.error) {
        toast({
          title: 'Fout',
          description: data.error,
          variant: 'destructive',
        });
        return;
      }

      // Sign in with the new credentials
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: invitation!.email,
        password: password,
      });

      if (signInError) {
        console.error('Sign in error:', signInError);
        toast({
          title: 'Account aangemaakt',
          description: 'Uw account is aangemaakt. U kunt nu inloggen.',
        });
        navigate('/');
        return;
      }

      toast({
        title: 'Welkom!',
        description: 'Uw account is succesvol aangemaakt',
      });

      // Redirect to home (CustomerPortal will be shown automatically)
      navigate('/');
      
    } catch (err) {
      console.error('Error accepting invitation:', err);
      toast({
        title: 'Fout',
        description: 'Er is een fout opgetreden bij het accepteren van de uitnodiging',
        variant: 'destructive',
      });
    } finally {
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Uitnodiging laden...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-2">
              <XCircle className="h-6 w-6 text-destructive" />
              <CardTitle>Ongeldige Uitnodiging</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button 
              onClick={() => navigate('/')} 
              className="w-full mt-4"
            >
              Terug naar inloggen
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-6 w-6 text-primary" />
            <CardTitle>Welkom bij AllParts Route</CardTitle>
          </div>
          <CardDescription>
            U bent uitgenodigd om uw leveringen te kunnen volgen voor{' '}
            <strong>{invitation?.customers?.name}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAccept} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={invitation?.email || ''}
                disabled
                className="bg-muted"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Wachtwoord</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimaal 8 karakters"
                required
                disabled={accepting}
              />
              <p className="text-xs text-muted-foreground">
                {PASSWORD_REQUIREMENTS_TEXT}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Bevestig wachtwoord</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Herhaal uw wachtwoord"
                required
                disabled={accepting}
              />
            </div>

            <Alert>
              <AlertDescription>
                <strong>Met uw klantportaal kunt u:</strong>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>Live tracking van uw leveringen bekijken</li>
                  <li>Geschatte aankomsttijd (ETA) zien</li>
                  <li>Aantal resterende stops volgen</li>
                  <li>Uw leveringsgeschiedenis bekijken (laatste 7 dagen)</li>
                </ul>
              </AlertDescription>
            </Alert>

            <Button 
              type="submit" 
              className="w-full" 
              disabled={accepting}
            >
              {accepting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Account aanmaken...
                </>
              ) : (
                'Account aanmaken'
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Door een account aan te maken gaat u akkoord met onze voorwaarden
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
