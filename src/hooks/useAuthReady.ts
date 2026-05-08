import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

export const useAuthReady = () => {
  const { user, session, loading, rolesLoaded } = useSimpleAuth();

  const isAuthenticated = Boolean(session?.user);
  const isReady = !loading && (!isAuthenticated || rolesLoaded);
  const canQueryCompanyData =
    isReady &&
    isAuthenticated &&
    Boolean(user) &&
    (Boolean(user?.company_id) || user?.role === 'super_admin');

  return {
    user,
    session,
    loading,
    rolesLoaded,
    isAuthenticated,
    isReady,
    canQueryCompanyData,
  };
};