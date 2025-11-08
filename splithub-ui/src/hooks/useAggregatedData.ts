import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { testsApi } from '../api/testsApi';
import { AggregatedTestData } from '../types/models';

/**
 * Hook for fetching aggregated test data
 */
const useAggregatedData = (testId: string): {
  aggregatedData: AggregatedTestData | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
} => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  }: UseQueryResult<AggregatedTestData, Error> = useQuery({
    queryKey: ['testData', testId],
    queryFn: () => testsApi.getAggregatedTestData(testId),
    enabled: !!testId,
    staleTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: false,
  });

  return {
    aggregatedData: data || null,
    isLoading,
    isError,
    error,
    refetch,
  };
};

export default useAggregatedData;