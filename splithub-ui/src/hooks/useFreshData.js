import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Hook for forcing cache invalidation to ensure fresh data
 * This helps solve aggressive caching issues in the app
 */
export const useFreshData = () => {
  const queryClient = useQueryClient();

  const invalidateTestData = useCallback((testId) => {
    if (!testId) return;

    console.log(`[useFreshData] Invalidating cache for test: ${testId}`);

    // Invalidate all test-related caches
    queryClient.invalidateQueries(['allTestData', testId]);
    queryClient.invalidateQueries(['testData', testId]);
  }, [queryClient]);

  const invalidateProjectData = useCallback((projectId) => {
    if (!projectId) return;

    console.log(`[useFreshData] Invalidating cache for project: ${projectId}`);

    // Invalidate project-related caches
    queryClient.invalidateQueries(['projectDetails', projectId]);
    queryClient.invalidateQueries(['allProjectTests']);
  }, [queryClient]);

  const invalidateWebsiteData = useCallback((websiteId) => {
    if (!websiteId) return;

    console.log(`[useFreshData] Invalidating cache for website: ${websiteId}`);

    // Invalidate website-related caches
    queryClient.invalidateQueries(['tests', websiteId]);
    queryClient.invalidateQueries(['websiteAndRole', websiteId]);
  }, [queryClient]);

  const invalidateAllData = useCallback(() => {
    console.log('[useFreshData] Invalidating all caches');
    queryClient.invalidateQueries();
  }, [queryClient]);

  const refetchTestData = useCallback((testId) => {
    if (!testId) return;

    console.log(`[useFreshData] Refetching test data: ${testId}`);

    // Force refetch of test data
    queryClient.refetchQueries(['allTestData', testId]);
    queryClient.refetchQueries(['testData', testId]);
  }, [queryClient]);

  return {
    invalidateTestData,
    invalidateProjectData,
    invalidateWebsiteData,
    invalidateAllData,
    refetchTestData,
  };
};

export default useFreshData;
