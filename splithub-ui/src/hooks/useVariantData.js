import { useQuery } from '@tanstack/react-query';
import axios from '/axiosConfig';

const fetchVariantData = async ({ queryKey }) => {
  const [, testId] = queryKey;
  const response = await axios.get(`/api/tests/${testId}/variant-data`);
  return response.data;
};

export const useVariantData = (testId) => {
  return useQuery({
    queryKey: ['variantData', testId],
    queryFn: fetchVariantData,
  });
};
