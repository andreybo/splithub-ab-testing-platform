import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { onboardingApi } from '../api/onboardingApi';

export const useOnboarding = () => {
  const { user } = useAuth();
  const [onboardingStatus, setOnboardingStatus] = useState({
    isCompleted: true, // By default consider completed, so we don't show onboarding until we're sure it's needed
    isLoading: true,
    error: null
  });

  const checkOnboardingStatus = async () => {

    if (!user) {
      setOnboardingStatus({
        isCompleted: true,
        isLoading: false,
        error: null
      });
      return;
    }

    try {
      const data = await onboardingApi.getStatus();

      setOnboardingStatus({
        isCompleted: data.onboarding_completed,
        isLoading: false,
        error: null
      });

    } catch (error) {
      setOnboardingStatus({
        isCompleted: true,
        isLoading: false,
        error: 'Failed to check onboarding status'
      });
    }
  };

  // Function to manually refresh onboarding status
  const refreshOnboardingStatus = () => {
    setOnboardingStatus(prev => ({ ...prev, isLoading: true }));
    checkOnboardingStatus();
  };

  useEffect(() => {
    // Reset state when user changes
    if (!user) {
      setOnboardingStatus({
        isCompleted: true,
        isLoading: false,
        error: null
      });
      return;
    }

    setOnboardingStatus(prev => ({ ...prev, isLoading: true }));
    checkOnboardingStatus();
  }, [user?.id]); // Only depend on user ID, not the whole user object

  return {
    ...onboardingStatus,
    refreshOnboardingStatus
  };
};
