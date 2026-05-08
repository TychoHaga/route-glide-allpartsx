import React, { useEffect, useState } from 'react';
import { type EmailOtpType } from '@supabase/supabase-js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase, cleanupCorruptSession } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '@/utils/logger';

type SupportedResetType = Extract<EmailOtpType, 'recovery' | 'invite' | 'signup'>;

const isSupportedResetType = (value: string | null): value is SupportedResetType => {
  return value === 'recovery' || value === 'invite' || value === 'signup';
};

const ResetPassword = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingLink, setIsCheckingLink] = useState(true);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;

    const establishResetSession = async () => {
      setIsCheckingLink(true);
      setLinkError(null);

      try {
        cleanupCorruptSession();

        const searchParams = new URLSearchParams(location.search);
        const tokenHash = searchParams.get('token_hash');
        const searchType = searchParams.get('type');
        const code = searchParams.get('code');

        const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const hashType = hashParams.get('type');

        if (tokenHash && isSupportedResetType(searchType)) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: searchType,
          });

          if (error) {
            // The server may have consumed the token successfully even though
            // the client received a network error (e.g. due to a page reload).
            // Wait briefly and check if the SDK already established the session.
            await new Promise((r) => setTimeout(r, 500));
            const { data: { session: fallbackSession } } = await supabase.auth.getSession();
            if (!fallbackSession) {
              throw error;
            }
            // Session exists — verifyOtp succeeded server-side
          }
        } else if (code && isSupportedResetType(searchType)) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);

          if (error) throw error;
          if (!data.session) {
            throw new Error('No reset session returned from exchangeCodeForSession');
          }
        } else if (accessToken && refreshToken && isSupportedResetType(hashType)) {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) throw error;
          if (!data.session) {
            throw new Error('No reset session returned from setSession');
          }
        }

        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          // One more retry after a brief delay
          await new Promise((r) => setTimeout(r, 300));
          const { data: { session: retrySession }, error: retryError } = await supabase.auth.getSession();
          if (retryError || !retrySession) {
            throw sessionError;
          }
        }

        // Re-fetch in case the earlier check was the one that succeeded
        const { data: { session: finalSession } } = await supabase.auth.getSession();
        if (!finalSession) {
          throw new Error('No valid recovery session found');
        }

        if (!cancelled) {
          setIsSessionReady(true);

          if (window.location.search || window.location.hash) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      } catch (error) {
        console.error('Reset link validation error:', error);

        if (!cancelled) {
          setIsSessionReady(false);
          setLinkError('De reset link is ongeldig of verlopen. Vraag een nieuwe aan.');
        }
      } finally {
        if (!cancelled) {
          setIsCheckingLink(false);
        }
      }
    };

    void establishResetSession();

    return () => {
      cancelled = true;
    };
  }, [location.hash, location.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast({
        title: 'Wachtwoorden komen niet overeen',
        description: 'Controleer of beide wachtwoorden hetzelfde zijn.',
        variant: 'destructive',
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: 'Wachtwoord te kort',
        description: 'Het wachtwoord moet minimaal 6 karakters lang zijn.',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) throw error;

      toast({
        title: 'Wachtwoord bijgewerkt',
        description: 'Uw wachtwoord is succesvol bijgewerkt. U wordt nu doorgestuurd.',
      });

      await supabase.auth.signOut();
      window.setTimeout(() => {
        navigate('/', { replace: true });
      }, 1500);
    } catch (error: unknown) {
      let errorMessage = 'Er is een fout opgetreden bij het bijwerken van het wachtwoord';

      if (getErrorMessage(error)?.includes('session_not_found')) {
        errorMessage = 'Uw sessie is verlopen. Vraag een nieuwe reset link aan.';
      } else if (getErrorMessage(error)?.includes('invalid')) {
        errorMessage = 'Ongeldige reset link. Vraag een nieuwe aan.';
      } else if (getErrorMessage(error)) {
        errorMessage = getErrorMessage(error);
      }

      toast({
        title: 'Fout bij bijwerken wachtwoord',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-20 h-20 flex items-center justify-center">
            <img
              src="/assets/allparts-a-logo-v2.png"
              alt="AllParts Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <CardTitle className="text-2xl font-bold text-foreground">
            {linkError ? 'Reset link ongeldig' : 'Nieuw wachtwoord'}
          </CardTitle>
          <p className="text-muted-foreground">
            {linkError
              ? linkError
              : isCheckingLink
                ? 'Reset link wordt gecontroleerd...'
                : 'Voer uw nieuwe wachtwoord in'}
          </p>
        </CardHeader>
        <CardContent>
          {linkError ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Vraag een nieuwe link aan vanuit het inlogscherm en gebruik alleen de meest recente email.
              </p>
              <Button type="button" variant="outline" className="w-full" onClick={() => navigate('/', { replace: true })}>
                Terug naar login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nieuw wachtwoord</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="text-lg py-3"
                  minLength={6}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Bevestig wachtwoord</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="text-lg py-3"
                  minLength={6}
                />
              </div>
              <Button
                type="submit"
                className="w-full py-3 text-lg"
                disabled={isLoading || isCheckingLink || !isSessionReady}
              >
                {isLoading
                  ? 'Bezig met bijwerken...'
                  : isCheckingLink
                    ? 'Link controleren...'
                    : !isSessionReady
                      ? 'Sessie laden...'
                      : 'Wachtwoord bijwerken'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;
