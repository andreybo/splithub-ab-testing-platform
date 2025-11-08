import React from 'react';
import { useOnboarding } from '../../hooks/useOnboarding';
import { useAuth } from '../../contexts/AuthContext';
import OnboardingChain from './OnboardingChain';
import Loading from '../ui/Loading';

const OnboardingWrapper = ({ children }) => {
  const { user, isAuthInitializing } = useAuth();
  const { isCompleted, isLoading, refreshOnboardingStatus } = useOnboarding();


  // Don't show onboarding during auth initialization
  if (isAuthInitializing) {
    return <Loading />;
  }

  // Don't show onboarding if user is not authenticated
  if (!user) {
    return children;
  }

  // Show loading while checking onboarding status
  if (isLoading) {
    return <Loading />;
  }

  // Show onboarding ONLY if explicitly not completed
  if (isCompleted === false) {
    return <OnboardingChain onComplete={refreshOnboardingStatus} />;
  }

  // Show normal app if onboarding is completed
  return children;
};

export default OnboardingWrapper;
