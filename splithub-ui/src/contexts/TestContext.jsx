import React, { createContext, useContext, useState } from 'react';
import axios from '/axiosConfig';
import toast from "react-hot-toast";
import { useMutation, useQueryClient } from '@tanstack/react-query';

const TestContext = createContext();

export const useTests = () => useContext(TestContext);

export const TestProvider = ({ children }) => {
  const [tests, setTests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  const fetchTestsForWebsite = async (websiteId) => {
    setIsLoading(true);
    try {
      const response = await axios.get(`/api/tests?website_id=${websiteId}`);
      setTests(response.data);
    } catch (error) {
      console.error('Error fetching tests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTestById = async (testId) => {
    try {
      const response = await axios.get(`/api/tests/${testId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching test:', error);
      throw error;
    }
  };

  const fetchVariantsByTestId = async (testId) => {
    try {
      const response = await axios.get(`/api/test_variants?test_id=${testId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching variants:', error);
      throw error;
    }
  };

  const getImpressionDataForProject = async (projectId) => {
    try {
      const response = await axios.get(`/api/projects/${projectId}/impressions`);
      return response.data;
    } catch (error) {
      console.error('Error fetching impression data:', error);
      throw error;
    }
  };

  const getProjectIdFromWebsiteId = async (websiteId) => {
    try {
      const response = await axios.get(`/api/websites/${websiteId}`);
      return response.data.project_id;
    } catch (error) {
      console.error('Error fetching project ID:', error);
      throw error;
    }
  };

  const getWebsiteById = async (websiteId) => {
    try {
      const response = await axios.get(`/api/websites/${websiteId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching website:', error);
      throw error;
    }
  };

  const getRole = async (project_id, user_id) => {
    try {
      const response = await axios.get(`/api/project_access/role?project_id=${project_id}&user_id=${user_id}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching role:', error);
      throw error;
    }
  };

  const createTestMutation = useMutation({
    mutationFn: async (testData) => {
      const response = await axios.post('/api/tests', testData);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries('tests');
      toast.success("Test created successfully");
    },
    onError: (error) => {
      console.error('Error creating test:', error);
      console.log('Error creating test. Please try again.');
    }
  });

  const updateTestMutation = useMutation({
    mutationFn: async ({ test_id, updateData }) => {
      await axios.put(`/api/tests/${test_id}`, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries('tests');
      toast.success("Test updated successfully");
    },
    onError: (error) => {
      console.error('Error updating test:', error);
      console.log('Error updating test. Please try again.');
    }
  });

  const deleteTestMutation = useMutation({
    mutationFn: async (testId) => {
      await axios.delete(`/api/tests/${testId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries('tests');
      toast.success("Test deleted successfully");
    },
    onError: (error) => {
      console.error('Error deleting test:', error);
      console.log('Error deleting test. Please try again.');
    }
  });

  const addTestVariantMutation = useMutation({
    mutationFn: async (variantData) => {
      const dataToSend = {
        ...variantData,
        variant_id: variantData.variant_id ? variantData.variant_id.toString() : undefined,
        test_id: variantData.test_id.toString(),
      };

      const response = await axios.post('/api/test_variants', dataToSend);
      return response.data; // Ensure the backend returns the expected data format
    },
    onSuccess: () => {
      queryClient.invalidateQueries('testVariants');
      // Comment out the toast here to avoid multiple success messages
      // toast.success("Variant added successfully");
    },
    onError: (error) => {
      console.error('Error adding variant:', error);
      console.log('Error adding variant. Please try again.');
    }
  });

  const handleSendForAnalysis = async (testId) => {
    try {
      const response = await axios.post(`/api/analyze-test/${testId}`);
      console.log(response.data);
      toast.success('Analysis initiated successfully!');
    } catch (error) {
      console.error('Error initiating analysis:', error);
      console.log('Failed to initiate analysis.');
    }
  };

  const updateTestVariantMutation = useMutation({
    mutationFn: async ({ variantId, variantData }) => {
      if (!variantId || !variantData.name || !variantData.page_path || !variantData.full_url) {
        throw new Error("Missing required fields for updating variant.");
      }

      const dataToSend = {
        name: variantData.name,
        full_url: variantData.full_url,
        page_path: variantData.page_path
      };

      const response = await axios.put(`/api/test_variants/${variantId}`, dataToSend);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries('testVariants');
      toast.success("Variant updated successfully");
    },
    onError: (error) => {
      console.error('Error updating variant:', error);
      console.log('Error updating variant. Please try again.');
    }
  });

  const deleteTestVariantMutation = useMutation({
    mutationFn: async ({ variant_id, test_id }) => {
      if (!variant_id || !test_id) {
        throw new Error("variant_id and test_id are required for deleting a test variant");
      }
      await axios.delete(`/api/test_variants/${variant_id}?test_id=${test_id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries('testVariants');
      toast.success("Variant deleted successfully");
    },
    onError: (error) => {
      console.error('Error deleting variant:', error);
      console.log('Error deleting variant. Please try again.');
    }
  });

  const updateProjectImpressions = useMutation({
    mutationFn: async ({ projectId, impressionLimit, action }) => {
      const response = await axios.put(`/api/projects/${projectId}/impressions`, {
        impressionLimit,
        action
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries('projects');
      toast.success("Project impressions updated successfully");
    },
    onError: (error) => {
      console.error('Error updating project impressions:', error);
      console.log('Error updating project impressions. Please try again.');
    }
  });

  const saveTestAndVariants = async (testDetails) => {
    try {
      const payload = {
        test_id: testDetails.test_id,
        start_date: testDetails.start_date || null,
        end_date: testDetails.end_date || null,
        status: testDetails.status,
        traffic_percentage: testDetails.traffic_percentage || 0,
        impression_limit: testDetails.impression_limit || 0,
        description: testDetails.description || null,
        variants: testDetails.variants.map(variant => ({
          variant_id: variant.variant_id || null,
          name: variant.name,
          full_url: variant.full_url,
          page_path: variant.page_path
        })),
        frozen: testDetails.frozen || null,
        variants_to_delete: testDetails.variants_to_delete || []
      };

      console.log("Payload to update test and variants:", payload);
      console.log("Variants breakdown:", payload.variants.map(v => ({
        name: v.name,
        has_variant_id: !!v.variant_id,
        variant_id: v.variant_id,
        full_url: v.full_url,
        page_path: v.page_path
      })));

      const response = await axios.post('/api/tests/update', payload);
      console.log("Save response:", response.data);
      return response.data;
    } catch (error) {
      console.error('Error updating test and variants:', error.response ? error.response.data : error.message);
      throw error;
    }
  };


  return (
    <TestContext.Provider
      value={{
        tests,
        isLoading,
        fetchTestsForWebsite,
        handleSendForAnalysis,
        fetchTestById,
        fetchVariantsByTestId,
        createTest: createTestMutation.mutate,
        updateTest: updateTestMutation.mutate,
        deleteTest: deleteTestMutation.mutate,
        addTestVariant: addTestVariantMutation.mutate,
        updateTestVariant: updateTestVariantMutation.mutate,
        deleteTestVariant: deleteTestVariantMutation.mutate,
        getImpressionDataForProject,
        getProjectIdFromWebsiteId,
        getWebsiteById,
        getRole,
        updateProjectImpressions: updateProjectImpressions.mutate,
        saveTestAndVariants,
      }}
    >
      {children}
    </TestContext.Provider>
  );
};
