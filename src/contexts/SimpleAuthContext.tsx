import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { AuthUser } from '@/types/auth';
import { supabase, cleanupCorruptSession, clearStoredSession } from '@/integrations/supabase/client';
import { useAuthActions } from '@/hooks/useAuthActions';
import { setSentryUser, addBreadcrumb } from '@/config/sentry';
import { logger } from '@/utils/logger';

interface SimpleAuthContextType {
  user: AuthUser | null;
  session: Session | null;
  loading: boolean;
  rolesLoaded: boolean; // NEW: indicates if roles have been fully hydrated
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string, companyId?: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const SimpleAuthContext = createContext<SimpleAuthContextType | undefined>(undefined);

export const SimpleAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [rolesLoaded, setRolesLoaded] = useState(false); // NEW: track if roles are fully loaded

  // Create stable callback refs to prevent hook recreation
  const userCallbackRef = React.useCallback((newUser: AuthUser | null) => {
    setUser(newUser);
  }, []);

  const sessionCallbackRef = React.useCallback((newSession: any) => {
    setSession(newSession);
  }, []);

  const loadingCallbackRef = React.useCallback((newLoading: boolean) => {
    setLoading(newLoading);
  }, []);

  const authActions = React.useMemo(() => ({
    setUser: userCallbackRef,
    setSession: sessionCallbackRef,
    setLoading: loadingCallbackRef,
    user
  }), [userCallbackRef, sessionCallbackRef, loadingCallbackRef, user]);

  const { signIn, signUp, signOut, resetPassword } = useAuthActions(authActions);

  const createAuthUser = (authUser: any, profile?: any, userRoles?: any[]): AuthUser => {
    const metadataRole = authUser?.user_metadata?.role;
    const metadataCompanyId =
      typeof authUser?.user_metadata?.company_id === 'string' && authUser.user_metadata.company_id.length > 0
        ? authUser.user_metadata.company_id
        : null;

    // Use DB roles as source of truth; only fall back to metadata when no DB roles available
    const dbRoles = userRoles?.map(r => r.role as 'super_admin' | 'admin' | 'balie' | 'driver' | 'customer') || [];
    
    let roles: Array<'super_admin' | 'admin' | 'balie' | 'driver' | 'customer'>;
    if (dbRoles.length > 0) {
      // DB roles are authoritative — do NOT mix in stale metadata role
      roles = dbRoles;
    } else if (
      metadataRole === 'super_admin' || metadataRole === 'admin' || metadataRole === 'balie' || metadataRole === 'driver' || metadataRole === 'customer'
    ) {
      // No DB roles yet (pre-hydration) — use metadata as temporary fallback
      roles = [metadataRole];
    } else {
      roles = ['driver']; // Final fallback
    }
    
    // Determine primary role (highest privilege)
    const primary_role = roles.includes('super_admin') 
      ? 'super_admin' 
      : roles.includes('admin') 
        ? 'admin' 
        : roles.includes('balie')
          ? 'balie'
          : roles.includes('driver')
            ? 'driver'
            : roles.includes('customer')
              ? 'customer'
              : 'driver'; // Final fallback
    
    return {
      id: authUser.id,
      email: authUser.email || '',
      name: profile?.name || authUser.user_metadata?.name || authUser.email || '',
      roles,
      primary_role,
      role: primary_role, // Backwards compatibility
      company_id: profile?.company_id || metadataCompanyId,
      approved: profile?.approved || false,
      phone_number: profile?.phone_number || null,
      last_seen_at: profile?.last_seen_at || null
    };
  };

  useEffect(() => {
    let mounted = true;
    let initialLoadComplete = false;

    let currentUserId: string | null = null;

    cleanupCorruptSession();

    // Listen for auth changes FIRST (keep callback synchronous to avoid deadlocks)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;

        logger.log('Auth state change:', event, nextSession?.user?.email);

        addBreadcrumb(
          'auth',
          `Auth event: ${event}`,
          {
            event,
            userId: nextSession?.user?.id,
            email: nextSession?.user?.email,
          },
          event === 'SIGNED_OUT' ? 'info' : 'debug'
        );

        // Update session immediately
        setSession(nextSession);

        // Provide a fast fallback user to avoid blank screens while hydrating profile/roles
        if (nextSession?.user) {
          const isNewUser = nextSession.user.id !== currentUserId;
          currentUserId = nextSession.user.id;
          
          if (isNewUser) {
            // New user signed in — need full hydration
            setUser(createAuthUser(nextSession.user));
            setRolesLoaded(false);
          }
          // For TOKEN_REFRESHED / same user, keep existing user & roles intact
        } else {
          currentUserId = null;
          setUser(null);
          setSentryUser(null);
          setRolesLoaded(true); // No user = no roles to load
        }

        if (!initialLoadComplete || ['SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY'].includes(event)) {
          setLoading(false);
          initialLoadComplete = true;
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session: existingSession }, error }) => {
      if (!mounted) return;

      if (error) {
        console.error('Session fetch error:', error);
        clearStoredSession();
        setSession(null);
        setUser(null);
        setRolesLoaded(true);
        setLoading(false);
        return;
      }

      setSession(existingSession);
      if (existingSession?.user) {
        setUser(createAuthUser(existingSession.user));
        setRolesLoaded(false); // Roles will be hydrated in the next useEffect
      } else {
        setUser(null);
        setRolesLoaded(true); // No user = no roles to load
      }

      setLoading(false);
      initialLoadComplete = true;
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Hydrate user with profile + roles outside the auth callback (safe)
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      if (!session?.user) return;

      try {
        const [profileResult, rolesResult] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', session.user.id).single(),
          supabase.from('user_roles').select('role').eq('user_id', session.user.id),
        ]);

        if (profileResult.error) {
          throw profileResult.error;
        }

        if (rolesResult.error) {
          throw rolesResult.error;
        }

        if (cancelled) return;

        const enhancedUser = createAuthUser(
          session.user,
          profileResult.data || undefined,
          rolesResult.data || []
        );

        setUser(enhancedUser);
        setRolesLoaded(true); // Mark roles as loaded after hydration
        setSentryUser({
          id: enhancedUser.id,
          email: enhancedUser.email,
          role: enhancedUser.primary_role,
          company_id: enhancedUser.company_id || undefined,
        });

        void supabase
          .from('profiles')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', session.user.id);
      } catch (error) {
        console.error('Profile/roles fetch failed:', error);
        if (!cancelled && session?.user) {
          setUser(createAuthUser(session.user));
          setRolesLoaded(true); // Even on error, mark as loaded to prevent infinite loading
        }
      }
    };

    hydrate();

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (session?.access_token) {
      supabase.realtime.setAuth(session.access_token);
    }
  }, [session?.access_token]);

  // Heartbeat to update last_seen_at every 5 minutes for active users
  useEffect(() => {
    if (!session?.user) return;

    const interval = window.setInterval(async () => {
      try {
        await supabase
          .from('profiles')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', session.user!.id);
      } catch {
        // ignore
      }
    }, 5 * 60 * 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [session?.user?.id]);

  const value = {
    user,
    session,
    loading,
    rolesLoaded,
    signIn,
    signUp,
    signOut,
    resetPassword,
  };

  return (
    <SimpleAuthContext.Provider value={value}>
      {children}
    </SimpleAuthContext.Provider>
  );
};

export const useSimpleAuth = () => {
  const context = useContext(SimpleAuthContext);
  if (context === undefined) {
    throw new Error('useSimpleAuth must be used within a SimpleAuthProvider');
  }
  return context;
};