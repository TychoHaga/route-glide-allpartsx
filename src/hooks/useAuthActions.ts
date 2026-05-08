
import { supabase, cleanupCorruptSession, clearStoredSession } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { AuthUser } from '@/types/auth';
import { addBreadcrumb, captureException } from '@/config/sentry';
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage';
import { logger, getErrorMessage } from '@/utils/logger';

interface UseAuthActionsProps {
  setUser: (user: AuthUser | null) => void;
  setSession: (session: any) => void;
  setLoading: (loading: boolean) => void;
  user: AuthUser | null;
}

export const useAuthActions = ({ setUser, setSession, setLoading, user }: UseAuthActionsProps) => {
  const { toast } = useToast();

  const clearDriverSelection = () => {
    safeLocalStorage.removeItem('selectedDriverId');
    safeLocalStorage.removeItem('selectedDriverName');
    safeLocalStorage.removeItem('selectedDriverTimestamp');
    safeSessionStorage.removeItem('selectedDriverId');
    safeSessionStorage.removeItem('selectedDriverName');
    safeSessionStorage.removeItem('selectedDriverTimestamp');
  };

  const clearSessionStorageSafely = () => {
    safeSessionStorage.clear();
  };

  const isRecoverableSessionError = (error: unknown) => {
    const message = error instanceof Error ? getErrorMessage(error).toLowerCase() : String(error).toLowerCase();

    return [
      'refresh_token',
      'invalid refresh token',
      'invalid token',
      'jwt',
      'session',
      'bad_jwt',
      'auth session missing',
    ].some((value) => message.includes(value));
  };

  const resetLocalSessionState = async () => {
    cleanupCorruptSession();

    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Ignore local cleanup errors and hard-reset storage below
    }

    clearStoredSession();
    clearDriverSelection();
  };

  const signIn = async (email: string, password: string) => {
    try {
      addBreadcrumb('auth', 'Sign in attempt', { email }, 'info');

      cleanupCorruptSession();

      let { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error && isRecoverableSessionError(error)) {
        addBreadcrumb('auth', 'Retrying sign in after local session reset', { email, error: getErrorMessage(error) }, 'warning');

        await resetLocalSessionState();

        const retryResult = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        error = retryResult.error;
      }

      if (error) {
        addBreadcrumb('auth', 'Sign in failed', { email, error: getErrorMessage(error) }, 'error');
        throw error;
      }

      addBreadcrumb('auth', 'Sign in successful', { email }, 'info');
      // Success message - auth state listener will handle the rest
      toast({
        title: "Welkom terug!",
        description: "Je bent succesvol ingelogd.",
      });
    } catch (error: unknown) {
      captureException(error as Error, { context: 'signIn', email });

      const errMsg = getErrorMessage(error);
      console.error('Sign in error details:', errMsg);

      const normalizedMessage = errMsg.toLowerCase();
      const rawMessage = errMsg;
      const description = normalizedMessage.includes('invalid login credentials')
        ? 'Ongeldige email of wachtwoord'
        : normalizedMessage.includes('email not confirmed')
          ? 'Bevestig eerst je emailadres via de link in je mailbox.'
          : rawMessage || 'Er is een probleem opgetreden bij het inloggen';

      toast({
        title: "Login fout", 
        description,
        variant: "destructive",
      });
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string, companyId?: string) => {
    try {
      // Validate input
      if (!email || !password || !name) {
        throw new Error('Alle velden zijn verplicht');
      }

      if (password.length < 6) {
        throw new Error('Wachtwoord moet minimaal 6 karakters lang zijn');
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Ongeldig email adres');
      }

      logger.log('Starting sign up process for:', email);

      // Use Supabase built-in signup which automatically creates the auth user
      // The profile will be created by the handle_new_user trigger
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: 'https://allpartsroute.com/',
          data: {
            name: name,
            role: 'driver', // Default role for new registrations
            company_id: companyId || null,
          },
        },
      });

      if (authError) {
        console.error('Supabase sign up error:', authError);
        
        // Handle specific errors
        if (authError.message?.includes('already registered') || authError.message?.includes('already been registered')) {
          throw new Error('Dit email adres is al geregistreerd. Probeer in te loggen.');
        }
        
        if (authError.message?.includes('invalid email')) {
          throw new Error('Ongeldig email adres');
        }
        
        throw new Error(authError.message || 'Kon account niet aanmaken');
      }

      logger.log('Auth signup successful:', authData.user?.id);

      // If user is created but needs email confirmation
      if (authData.user && !authData.session) {
        toast({
          title: "Bevestig je email",
          description: "We hebben een bevestigingslink naar je email gestuurd. Klik op de link om je account te activeren.",
        });
        return;
      }

      // If user is created and session exists (email confirmation disabled)
      if (authData.user && authData.session) {
        toast({
          title: "Account aangemaakt!",
          description: "Je account is aangemaakt en je bent nu ingelogd.",
        });
        return;
      }

      // Fallback message
      toast({
        title: "Account aangemaakt!",
        description: "Je account is aangemaakt. Check je email voor verdere instructies.",
      });

    } catch (error: unknown) {
      console.error('Sign up error:', error);
      toast({
        title: "Registratie fout",
        description: getErrorMessage(error) || "Er is een probleem opgetreden bij het aanmaken van je account",
        variant: "destructive",
      });
      throw error;
    }
  };

  const signOut = async () => {
    try {
      addBreadcrumb('auth', 'Sign out attempt', { userId: user?.id }, 'info');
      
      logger.log('Starting sign out process');
      setLoading(true);
      
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      
      logger.log('Sign out response:', { error });
      
      // Clear user and session state immediately
      setUser(null);
      setSession(null);
      
      // Clear any potentially corrupted session data regardless of error
      clearStoredSession();
      clearDriverSelection();
      clearSessionStorageSafely();
      
      // Ignore common logout errors - user is effectively logged out
      if (error && 
          !getErrorMessage(error)?.includes('session_not_found') && 
          !getErrorMessage(error)?.includes("doesn't exist") &&
          !getErrorMessage(error)?.includes('invalid_token') &&
          !getErrorMessage(error)?.includes('jwt') &&
          !getErrorMessage(error)?.includes('expired')) {
        
        addBreadcrumb('auth', 'Sign out failed', { error: getErrorMessage(error) }, 'error');
        logger.log('Unexpected logout error:', error);
        toast({
          title: "Fout bij uitloggen",
          description: "Er ging iets mis, maar je bent uitgelogd.",
          variant: "destructive",
        });
      } else {
        addBreadcrumb('auth', 'Sign out successful', {}, 'info');
        toast({
          title: "Uitgelogd",
          description: "Je bent succesvol uitgelogd.",
        });
      }
      
      // Force redirect to main page
      window.location.href = '/';
      
    } catch (error: unknown) {
      captureException(error as Error, { context: 'signOut' });
      console.error('Sign out error:', error);
      
      // Even if logout fails, clear local storage and show success
      clearStoredSession();
      clearDriverSelection();
      setUser(null);
      setSession(null);
      
      toast({
        title: "Uitgelogd",
        description: "Je bent uitgelogd.",
      });
      
      // Force redirect to main page
      window.location.href = '/';
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email: string) => {
    const HANDLED_RESET_PASSWORD_ERROR = 'RESET_PASSWORD_ALREADY_HANDLED';

    try {
      if (!email) {
        throw new Error('Email is verplicht');
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Ongeldig email adres');
      }

      logger.log('Sending password reset for:', email);

      const { data, error } = await supabase.functions.invoke('send-password-reset-email', {
        body: { email }
      });

      if (error) {
        let errorCode: string | null = null;
        const response = error?.context;
        const status = response?.status ?? error?.status ?? null;

        if (typeof response?.clone === 'function') {
          try {
            const errorPayload = await response.clone().json();
            errorCode = typeof errorPayload?.error === 'string' ? errorPayload.error : null;
          } catch {
            errorCode = null;
          }
        }

        console.error('Password reset edge function error:', {
          message: error?.message,
          status,
          errorCode,
        });

        if (status === 429 || errorCode === 'rate_limit_exceeded') {
          toast({
            title: 'Te veel pogingen',
            description: 'Je hebt onlangs al een resetmail aangevraagd. Wacht 15 minuten en probeer het opnieuw.',
            variant: 'destructive',
          });
          throw new Error(HANDLED_RESET_PASSWORD_ERROR);
        }

        toast({
          title: 'Fout bij reset',
          description: 'Er ging iets mis bij het versturen van de reset email. Probeer het later opnieuw.',
          variant: 'destructive',
        });
        throw new Error(HANDLED_RESET_PASSWORD_ERROR);
      }

      if (data?.error === 'rate_limit_exceeded') {
        toast({
          title: 'Te veel pogingen',
          description: 'Je hebt onlangs al een resetmail aangevraagd. Wacht 15 minuten en probeer het opnieuw.',
          variant: 'destructive',
        });
        throw new Error(HANDLED_RESET_PASSWORD_ERROR);
      }

      toast({
        title: 'Reset Link Verzonden',
        description: 'Check je email voor de wachtwoord reset link. De link is 24 uur geldig.',
      });
    } catch (error: unknown) {
      if (getErrorMessage(error) === HANDLED_RESET_PASSWORD_ERROR) {
        throw error;
      }

      console.error('Password reset error:', error);
      toast({
        title: 'Fout bij reset',
        description: 'Er ging iets mis bij het versturen van de reset email',
        variant: 'destructive',
      });
      throw error;
    }
  };

  return {
    signIn,
    signUp,
    signOut,
    resetPassword
  };
};
