import apiClient, { ApiResponse } from './apiClient';
import { Test, TestVariant, TestDetails } from '../types/models';

// Namespace for test-related API calls
export const testsApi = {
  /**
   * Get all tests for a website
   */
  getTestsByWebsiteId: async (websiteId: string): Promise<Test[]> => {
    const response = await apiClient.get<ApiResponse<Test[]>>(`/api/tests?website_id=${websiteId}`);
    return response.data.data || [];
  },

  /**
   * Get a test by ID
   */
  getTestById: async (testId: string): Promise<Test> => {
    const response = await apiClient.get<ApiResponse<Test>>(`/api/tests/${testId}`);
    return response.data.data as Test;
  },

  /**
   * Create a new test
   */
  createTest: async (testData: Partial<Test>): Promise<Test> => {
    const response = await apiClient.post<ApiResponse<Test>>('/api/tests', testData);
    return response.data.data as Test;
  },

  /**
   * Update a test
   */
  updateTest: async (testId: string, updateData: Partial<Test>): Promise<Test> => {
    const response = await apiClient.put<ApiResponse<Test>>(`/api/tests/${testId}`, updateData);
    return response.data.data as Test;
  },

  /**
   * Delete a test
   */
  deleteTest: async (testId: string): Promise<void> => {
    await apiClient.delete(`/api/tests/${testId}`);
  },

  /**
   * Get variants for a test
   */
  getTestVariants: async (testId: string): Promise<TestVariant[]> => {
    const response = await apiClient.get<ApiResponse<TestVariant[]>>(`/api/test_variants?test_id=${testId}`);
    return response.data.data || [];
  },

  /**
   * Create a test variant
   */
  createTestVariant: async (variantData: Partial<TestVariant>): Promise<TestVariant> => {
    const response = await apiClient.post<ApiResponse<TestVariant>>('/api/test_variants', variantData);
    return response.data.data as TestVariant;
  },

  /**
   * Update a test variant
   */
  updateTestVariant: async (variantId: string, updateData: Partial<TestVariant>): Promise<TestVariant> => {
    const response = await apiClient.put<ApiResponse<TestVariant>>(`/api/test_variants/${variantId}`, updateData);
    return response.data.data as TestVariant;
  },

  /**
   * Delete a test variant
   */
  deleteTestVariant: async (variantId: string, testId: string): Promise<void> => {
    await apiClient.delete(`/api/test_variants/${variantId}?test_id=${testId}`);
  },

  /**
   * Save test and variants in one operation
   */
  saveTestAndVariants: async (testDetails: TestDetails): Promise<void> => {
    await apiClient.post('/api/tests/update', testDetails);
  },

  /**
   * Get aggregated test data
   */
  getAggregatedTestData: async (testId: string): Promise<any> => {
    const response = await apiClient.get<ApiResponse<any>>(`/api/tests/${testId}/aggregated-data-with-ips`);
    return response.data.data;
  },
};