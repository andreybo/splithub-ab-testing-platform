import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from '/axiosConfig'; // Adjust the path based on the actual location
import { realTimeQueryConfig } from '../utils/queryConfig';

const fetchAllVariantAggregatedData = async (testId) => {

  try {
    const startTime = performance.now();

    const response = await axios.get(`/api/tests/${testId}/aggregated-data-with-ips`);

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    // Final data verification
    return response.data;
  } catch (error) {
    throw new Error(`Failed to fetch aggregated data: ${error.message}`);
  }
};

const useAggregatedData = (testId) => {

  const { data: aggregatedData, isLoading, error, isFetching, isStale, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['allTestData', testId],
    queryFn: () => fetchAllVariantAggregatedData(testId),
    enabled: !!testId,
    ...realTimeQueryConfig,
    onError: (error) => {
      // Only log error to console, don't show toast notifications
      // Error handling should be done by consuming components
      console.error('[useAggregatedData] Failed to fetch aggregated data:', error.message);
    }
  });

  useEffect(() => {


    if (aggregatedData) {

      // Check data quality
      const dataQuality = {
        has_global_stats: !!aggregatedData.global_statistics,
        has_variants: !!aggregatedData.variant_statistics && aggregatedData.variant_statistics.length > 0,
        has_timeline: !!aggregatedData.data_timeline,
        has_impressions: (aggregatedData.global_statistics?.impressions || 0) > 0,
        has_conversions: (aggregatedData.global_statistics?.conversions || 0) > 0
      };

    } else if (!isLoading && !error) {
    }

  }, [aggregatedData, isLoading, isFetching, error, testId, isStale, dataUpdatedAt]);

  return {
    aggregatedData,
    isLoading,
    error,
    isFetching,
    isStale,
    dataUpdatedAt,
    refetch
  };
};

export default useAggregatedData;
