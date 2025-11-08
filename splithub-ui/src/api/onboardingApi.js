import apiClient from './apiClient';

export const onboardingApi = {
  // Get onboarding status
  getStatus: async () => {
    const response = await apiClient.get('/api/onboarding/status');
    const data = response.data.data; // Unwrap the data property
    return data;
  },

  // Get detailed onboarding progress
  getProgress: async () => {
    const response = await apiClient.get('/api/onboarding/progress');
    return response.data.data; // Unwrap the data property
  },

  // Submit onboarding survey
  submitSurvey: async (data) => {
    console.log('API: Submitting survey with data:', data);
    const response = await apiClient.post('/api/onboarding/survey', data);
    console.log('API: Survey response:', response);
    console.log('API: Survey response data:', response.data);
    return response.data.data; // Unwrap the data property
  },

  // Add domain to project
  addDomain: async (projectId, websiteUrl) => {
    const response = await apiClient.post(`/api/onboarding/add-domain?project_id=${projectId}`, {
      websiteUrl
    });
    return response.data.data; // Unwrap the data property
  },

  // Create test for existing website
  createTest: async (websiteId, testData) => {
    const response = await apiClient.post(`/api/onboarding/create-test?website_id=${websiteId}`, testData);
    return response.data.data; // Unwrap the data property
  },

  // Complete onboarding
  completeOnboarding: async () => {
    const response = await apiClient.post('/api/onboarding/complete');
    return response.data.data; // Unwrap the data property
  },

  // Create first test (legacy - for backward compatibility)
  createFirstTest: async (projectId, websiteUrl) => {
    const response = await apiClient.post(`/api/onboarding/first-test?project_id=${projectId}`, {
      websiteUrl
    });
    return response.data.data; // Unwrap the data property
  },
};

export default onboardingApi;
