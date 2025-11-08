/**
 * Default query configuration for React Query to prevent aggressive caching issues
 * These settings ensure fresh data while maintaining reasonable performance
 */
export const defaultQueryConfig = {
  staleTime: 0, // Always consider data stale
  cacheTime: 60000, // Keep data in cache for 1 minute (reduced from default 5 minutes)
  refetchOnWindowFocus: true, // Refetch when user returns to tab
  refetchOnMount: true, // Always refetch when component mounts
  retry: 3, // Retry failed requests up to 3 times
  retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
};

/**
 * Configuration for frequently updated data (like test statistics)
 */
export const frequentUpdateQueryConfig = {
  ...defaultQueryConfig,
  refetchInterval: 30000, // Auto-refresh every 30 seconds
  cacheTime: 30000, // Even shorter cache time for frequently changing data
};

/**
 * Configuration for real-time data (like active test data)
 */
export const realTimeQueryConfig = {
  ...defaultQueryConfig,
  refetchInterval: (data) => {
    // Auto-refresh every 30 seconds for active tests, no auto-refresh for inactive ones
    const isActive = data?.global_statistics?.test_details?.status === 'active' ||
      data?.status === 'active';
    return isActive ? 30000 : false;
  },
  cacheTime: 30000,
};
