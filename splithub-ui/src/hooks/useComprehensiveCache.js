// src/hooks/useComprehensiveCache.js

import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import axios from '/axiosConfig';
import toast from 'react-hot-toast';

/**
 * Hook for comprehensive cache management
 * Provides functions to refresh all cache types when tests are activated/deactivated
 */
export const useComprehensiveCache = () => {

  // Mutation for refreshing caches on test activation
  const testActivationMutation = useMutation({
    mutationFn: async (testId) => {
      const response = await axios.post('/api/cache/refresh', {
        action: 'test_activation',
        test_id: testId
      });
      return response.data;
    },
    onSuccess: (data) => {
      console.log('Test activation cache refresh completed:', data);
      toast.success(`All caches refreshed for test activation (${data.duration_ms}ms)`);
    },
    onError: (error) => {
      console.error('Test activation cache refresh failed:', error);
    }
  });

  // Mutation for refreshing caches on test deactivation
  const testDeactivationMutation = useMutation({
    mutationFn: async (testId) => {
      const response = await axios.post('/api/cache/refresh', {
        action: 'test_deactivation',
        test_id: testId
      });
      return response.data;
    },
    onSuccess: (data) => {
      console.log('Test deactivation cache refresh completed:', data);
      toast.success(`All caches refreshed for test deactivation (${data.duration_ms}ms)`);
    },
    onError: (error) => {
      console.error('Test deactivation cache refresh failed:', error);
    }
  });

  // Mutation for refreshing all caches for a website
  const websiteRefreshMutation = useMutation({
    mutationFn: async (websiteId) => {
      const response = await axios.post('/api/cache/refresh', {
        action: 'website_refresh',
        website_id: websiteId
      });
      return response.data;
    },
    onSuccess: (data) => {
      console.log('Website cache refresh completed:', data);
      toast.success(`All caches refreshed for website (${data.duration_ms}ms)`);
    },
    onError: (error) => {
      console.error('Website cache refresh failed:', error);
    }
  });

  // Mutation for full cache refresh across all websites
  const fullRefreshMutation = useMutation({
    mutationFn: async () => {
      const response = await axios.post('/api/cache/refresh', {
        action: 'full_refresh'
      });
      return response.data;
    },
    onSuccess: (data) => {
      console.log('Full cache refresh completed:', data);
      toast.success(`Full cache refresh completed: ${data.successful_refreshes}/${data.total_websites} websites (${data.duration_ms}ms)`);
    },
    onError: (error) => {
      console.error('Full cache refresh failed:', error);
    }
  });

  // Function to check cache status
  const checkCacheStatus = useCallback(async (params = {}) => {
    try {
      const queryParams = new URLSearchParams();

      if (params.websiteId) {
        queryParams.append('website_id', params.websiteId);
      }

      if (params.testId) {
        queryParams.append('test_id', params.testId);
      }

      const response = await axios.get(`/api/cache/status?${queryParams.toString()}`);
      return response.data;
    } catch (error) {
      console.error('Cache status check failed:', error);
      throw error;
    }
  }, []);

  // Convenience function for test activation with cache refresh
  const handleTestActivation = useCallback(async (testId, options = {}) => {
    const { skipCacheRefresh = false, showToast = true } = options;

    try {
      if (!skipCacheRefresh) {
        if (showToast) {
          toast.loading('Refreshing all caches for test activation...', { id: `test-activation-${testId}` });
        }

        await testActivationMutation.mutateAsync(testId);

        if (showToast) {
          toast.dismiss(`test-activation-${testId}`);
        }
      }

      return { success: true, testId };
    } catch (error) {
      if (showToast) {
        toast.dismiss(`test-activation-${testId}`);
      }
      throw error;
    }
  }, [testActivationMutation]);

  // Convenience function for test deactivation with cache refresh
  const handleTestDeactivation = useCallback(async (testId, options = {}) => {
    const { skipCacheRefresh = false, showToast = true } = options;

    try {
      if (!skipCacheRefresh) {
        if (showToast) {
          toast.loading('Refreshing all caches for test deactivation...', { id: `test-deactivation-${testId}` });
        }

        await testDeactivationMutation.mutateAsync(testId);

        if (showToast) {
          toast.dismiss(`test-deactivation-${testId}`);
        }
      }

      return { success: true, testId };
    } catch (error) {
      if (showToast) {
        toast.dismiss(`test-deactivation-${testId}`);
      }
      throw error;
    }
  }, [testDeactivationMutation]);

  // Convenience function for website cache refresh
  const handleWebsiteRefresh = useCallback(async (websiteId, options = {}) => {
    const { showToast = true } = options;

    try {
      if (showToast) {
        toast.loading('Refreshing all caches for website...', { id: `website-refresh-${websiteId}` });
      }

      await websiteRefreshMutation.mutateAsync(websiteId);

      if (showToast) {
        toast.dismiss(`website-refresh-${websiteId}`);
      }

      return { success: true, websiteId };
    } catch (error) {
      if (showToast) {
        toast.dismiss(`website-refresh-${websiteId}`);
      }
      throw error;
    }
  }, [websiteRefreshMutation]);

  // Convenience function for full cache refresh
  const handleFullRefresh = useCallback(async (options = {}) => {
    const { showToast = true } = options;

    try {
      if (showToast) {
        toast.loading('Performing full cache refresh...', { id: 'full-refresh' });
      }

      const result = await fullRefreshMutation.mutateAsync();

      if (showToast) {
        toast.dismiss('full-refresh');
      }

      return { success: true, ...result };
    } catch (error) {
      if (showToast) {
        toast.dismiss('full-refresh');
      }
      throw error;
    }
  }, [fullRefreshMutation]);

  return {
    // Mutation objects (for more control)
    testActivationMutation,
    testDeactivationMutation,
    websiteRefreshMutation,
    fullRefreshMutation,

    // Convenience functions
    handleTestActivation,
    handleTestDeactivation,
    handleWebsiteRefresh,
    handleFullRefresh,

    // Utility functions
    checkCacheStatus,

    // Loading states
    isRefreshing: testActivationMutation.isPending ||
      testDeactivationMutation.isPending ||
      websiteRefreshMutation.isPending ||
      fullRefreshMutation.isPending,

    isTestActivationRefreshing: testActivationMutation.isPending,
    isTestDeactivationRefreshing: testDeactivationMutation.isPending,
    isWebsiteRefreshing: websiteRefreshMutation.isPending,
    isFullRefreshing: fullRefreshMutation.isPending,
  };
};
