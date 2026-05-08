import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthReady } from '@/hooks/useAuthReady';
import { logger } from '@/utils/logger';

interface OnboardingState {
  showOnboarding: boolean;
  isLoading: boolean;
  completeOnboarding: () => void;
}

export const useOnboarding = (): OnboardingState => {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isReady, isAuthenticated } = useAuthReady();

  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (!isReady) {
        setIsLoading(true);
        return;
      }

      if (!isAuthenticated || !user) {
        setIsLoading(false);
        setShowOnboarding(false);
        return;
      }

      try {
        setIsLoading(true);

        const { data, error } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Error checking onboarding status:', error);
          setShowOnboarding(false);
        } else if (!data) {
          // Profile doesn't exist yet - don't show onboarding until profile is created
          logger.log('Profile not found for onboarding check, skipping');
          setShowOnboarding(false);
        } else {
          // Show onboarding if not completed
          setShowOnboarding(data?.onboarding_completed !== true);
        }
      } catch (error) {
        console.error('Error in onboarding check:', error);
        setShowOnboarding(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkOnboardingStatus();
  }, [isAuthenticated, isReady, user?.id]);

  const completeOnboarding = useCallback(async () => {
    setShowOnboarding(false);
    if (user?.id) {
      try {
        await supabase
          .from('profiles')
          .update({ 
            onboarding_completed: true, 
            onboarding_completed_at: new Date().toISOString() 
          })
          .eq('id', user.id);
      } catch (error) {
        console.error('Error saving onboarding status:', error);
      }
    }
  }, [user?.id]);

  return {
    showOnboarding,
    isLoading,
    completeOnboarding
  };
};
