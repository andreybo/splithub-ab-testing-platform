import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/**
 * Hook for smart cache invalidation
 * Provides optimized cache management functions
 */
export const useCacheOptimization = () => {
  const queryClient = useQueryClient();

  // Smart invalidation for project-related data
  const invalidateProjectData = useCallback((projectId, options = {}) => {
    const { includeTests = false, includeWebsites = true } = options;

    // Core project data
    queryClient.invalidateQueries(['projectDetails', projectId]);
    queryClient.invalidateQueries(['projectsList']);

    if (includeWebsites) {
      queryClient.invalidateQueries(['websites', projectId]);
    }

    if (includeTests) {
      queryClient.invalidateQueries(['tests']);
    }
  }, [queryClient]);

  // Smart invalidation for website-related data
  const invalidateWebsiteData = useCallback((websiteId, projectId) => {
    queryClient.invalidateQueries(['websiteAndRole', websiteId]);
    queryClient.invalidateQueries(['tests', websiteId]);

    if (projectId) {
      queryClient.invalidateQueries(['projectDetails', projectId]);
    }
  }, [queryClient]);

  // Remove specific data from cache
  const removeFromCache = useCallback((queryKey) => {
    queryClient.removeQueries(queryKey);
  }, [queryClient]);

  // Update cache data directly without refetch
  const updateCacheData = useCallback((queryKey, updater) => {
    queryClient.setQueryData(queryKey, updater);
  }, [queryClient]);

  // Prefetch data for better UX
  const prefetchData = useCallback((queryKey, queryFn, options = {}) => {
    queryClient.prefetchQuery({
      queryKey,
      queryFn,
      staleTime: 2 * 60 * 1000, // 2 minutes
      ...options
    });
  }, [queryClient]);

  return {
    invalidateProjectData,
    invalidateWebsiteData,
    removeFromCache,
    updateCacheData,
    prefetchData
  };
};

export default useCacheOptimization;
