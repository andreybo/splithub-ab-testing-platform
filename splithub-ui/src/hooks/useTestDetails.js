import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTests } from '../contexts/TestContext';
import { useAuth } from '../contexts/AuthContext';
import { v4 as uuidv4 } from 'uuid';
import useAggregatedData from './useAggregatedData';
import { useComprehensiveCache } from './useComprehensiveCache';
import toast from 'react-hot-toast';
import axios from '/axiosConfig';
import { defaultQueryConfig } from '../utils/queryConfig';

const useTestDetails = (targetingRulesRef) => {
  const { website_id, test_id } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const {
    saveTestAndVariants,
    getImpressionDataForProject,
    getProjectIdFromWebsiteId,
    getWebsiteById,
    getRole,
    updateProjectImpressions,
    fetchTestById, // Add the missing import
  } = useTests();

  // Initialize comprehensive cache hook
  const {
    testActivationMutation: refreshCacheForTestActivation,
    testDeactivationMutation: refreshCacheForTestDeactivation,
    websiteRefreshMutation: refreshCacheForWebsite,
    isRefreshing
  } = useComprehensiveCache();

  // Local state
  const [testDetails, setTestDetails] = useState(null);
  const [testVariants, setTestVariants] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [testStatus, setTestStatus] = useState('');
  const [trafficPercentage, setTrafficPercentage] = useState('');
  const [impressionLimit, setImpressionLimit] = useState('');
  const [maxImpressions, setMaxImpressions] = useState(0);
  const [projectId, setProjectId] = useState(0);
  const [website, setWebsite] = useState(null);
  const [description, setDescription] = useState('');
  // Initialize activeTab from localStorage if available, otherwise default to 'settings'
  const [activeTab, setActiveTab] = useState(() => {
    const savedTab = localStorage.getItem(`activeTab_${test_id}`);
    return savedTab || 'settings';
  });
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingSave, setLoadingSave] = useState(false);
  const [loadingStart, setLoadingStart] = useState(false);
  const [variantsToDelete, setVariantsToDelete] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [frozenPagePath, setFrozenPagePath] = useState(null);
  const [recentlyStartedTest, setRecentlyStartedTest] = useState(false);

  // Get aggregated data
  const { aggregatedData, isLoading: isLoadingAggregatedData } = useAggregatedData(test_id);

  // Use aggregated data
  const effectiveAggregatedData = aggregatedData;
  const effectiveLoading = isLoadingAggregatedData;

  // From aggregated data we take test_details from global_statistics
  const effectiveTestDetails = effectiveAggregatedData?.global_statistics?.test_details;

  // Get test data directly from database for editing
  const { data: directTestData, isLoading: isLoadingDirectData } = useQuery({
    queryKey: ['testData', test_id],
    queryFn: () => fetchTestById(test_id),
    enabled: !!test_id,
    ...defaultQueryConfig,
  });

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        // Debug logging
        console.log('[useTestDetails] Fetching initial data for test:', test_id);
        console.log('[useTestDetails] Loading states:', {
          effectiveLoading,
          isLoadingDirectData,
          hasAggregatedData: !!effectiveAggregatedData,
          hasDirectData: !!directTestData,
          testStatus: effectiveTestDetails?.status
        });

        // Get projectId by website_id
        const pid = await getProjectIdFromWebsiteId(website_id);
        setProjectId(pid);
        if (pid) {
          getRole(pid, user.id).then((role) => {
            console.log('User role for project', pid, 'and user', user.id, ':', role);
            setUserRole(role);
          });
        }
        // Get impression data
        const impressions = await getImpressionDataForProject(pid);
        // Calculate available impressions (max - spent - reserved)
        setMaxImpressions(Math.max(0,
          (impressions.max_impressions || 0) -
          (impressions.spent_impressions || 0) -
          Math.max(0, impressions.reserved_impressions || 0)
        ));
        // Get website data
        const fetchedWebsite = await getWebsiteById(website_id);
        if (fetchedWebsite) {
          setWebsite(fetchedWebsite);
        } else {
          throw new Error('Website not found');
        }
        if (effectiveTestDetails) {
          // Now testDetails and related fields are taken from global_statistics.test_details
          setTestDetails(effectiveTestDetails);
          setStartDate(effectiveTestDetails.start_date || '');
          setEndDate(effectiveTestDetails.end_date || '');
          setTrafficPercentage(effectiveTestDetails.traffic_percentage || '');
          setTestStatus(effectiveTestDetails.status || 'inactive');
          setImpressionLimit(effectiveTestDetails.impression_limit || ''); // new field
          setDescription(effectiveTestDetails.description || '');

          // IMPROVED VARIANT DATA HANDLING:
          // Always prioritize directTestData for variant structure (names, URLs, etc.)
          // but supplement with aggregated data for stats (impressions, conversions)

          console.log('[useTestDetails] Processing variants - Available data:', {
            directVariants: directTestData?.variants?.length || 0,
            aggregatedVariants: effectiveAggregatedData?.variant_statistics?.length || 0,
            testStatus: effectiveTestDetails.status
          });

          if (directTestData && directTestData.variants && Array.isArray(directTestData.variants) && directTestData.variants.length > 0) {
            console.log('[useTestDetails] Using direct test data for variants:', directTestData.variants.length);
            const processedVariants = directTestData.variants.map(variant => ({
              ...variant,
              variant_name: variant.name || variant.variant_name, // Add variant_name for compatibility
              impressions: effectiveAggregatedData?.variant_statistics?.find(v => v.variant_id === variant.variant_id)?.impressions || 0,
              conversions: effectiveAggregatedData?.variant_statistics?.find(v => v.variant_id === variant.variant_id)?.conversions || 0,
            }));
            console.log('[useTestDetails] Processed direct variants:', processedVariants.map(v => ({
              variant_id: v.variant_id,
              name: v.variant_name,
              full_url: v.full_url
            })));
            setTestVariants(processedVariants);
          } else if (effectiveAggregatedData?.variant_statistics && effectiveAggregatedData.variant_statistics.length > 0) {
            // Only use aggregated data if direct data is unavailable
            console.warn('[useTestDetails] Direct test data unavailable, using aggregated data for variants');
            const aggregatedVariants = effectiveAggregatedData.variant_statistics;
            const processedVariants = aggregatedVariants.map(variant => ({
              variant_id: variant.variant_id,
              variant_name: variant.variant_name || variant.name || `Variant ${variant.variant_id}`,
              name: variant.name || variant.variant_name || `Variant ${variant.variant_id}`,
              full_url: variant.full_url || '',
              impressions: variant.impressions || 0,
              conversions: variant.conversions || 0,
              created_at: variant.created_at || new Date().toISOString(),
              // Add other necessary fields with default values
              status: variant.status || 'active',
            }));
            console.warn('Processed aggregated variants:', processedVariants);
            setTestVariants(processedVariants);
          } else {
            // Last resort: create a default variant to prevent empty display
            console.warn('[useTestDetails] No variant data available from any source, creating default');
            setTestVariants([{
              variant_id: 'default',
              variant_name: 'default',
              name: 'default',
              full_url: effectiveTestDetails.full_url || '',
              impressions: 0,
              conversions: 0,
              created_at: new Date().toISOString(),
              status: 'active',
            }]);
          }
          if (effectiveTestDetails.frozen) {
            setFrozenPagePath(effectiveTestDetails.frozen);
          }
        } else {
          throw new Error('No test details found in aggregated data');
        }
      } catch (error) {
        console.error('Failed to fetch initial data:', error);
        // Don't show error toast if we just started a test or are in loading state
        // This prevents showing error messages when data is temporarily unavailable after test activation
        if (!loadingStart && !recentlyStartedTest) {
          toast.error('Error fetching initial data. Please try again.');
        }
      } finally {
        setLoadingInitial(false);
      }
    };

    if (!effectiveLoading && !isLoadingDirectData) {
      fetchInitialData();
    }
  }, [
    website_id,
    user.id,
    getProjectIdFromWebsiteId,
    getImpressionDataForProject,
    getWebsiteById,
    getRole,
    effectiveAggregatedData,
    effectiveLoading,
    effectiveTestDetails,
    directTestData,
    isLoadingDirectData,
  ]);

  // Date validation example
  const validateDates = () => {
    const currentDate = new Date().toISOString().split('T')[0];
    const selectedStartDate = new Date(startDate);
    const selectedEndDate = new Date(endDate);
    if (startDate && selectedStartDate < new Date(currentDate)) {
      toast.error('Start date cannot be in the past');
      return false;
    }
    if (endDate && selectedEndDate < new Date(currentDate)) {
      toast.error('End date cannot be in the past');
      return false;
    }
    if (startDate && endDate && selectedStartDate > selectedEndDate) {
      toast.error('Start date cannot be after end date');
      return false;
    }
    return true;
  };

  // URL transformation for variants
  const processVariantUrl = (domain, inputUrl) => {
    try {
      const url = new URL(inputUrl, `https://${domain}`);
      const pagePath = url.pathname + url.search;
      return {
        full_url: url.href,
        page_path: pagePath,
      };
    } catch (error) {
      toast.error('Invalid URL. Please ensure it includes the domain.');
      throw new Error('Invalid URL');
    }
  };

  // Handler for updating "frozen" state
  const handleFreezeToggle = async (newFrozenPath) => {
    setLoadingSave(true);
    try {
      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        status: testStatus,
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0,
        description: description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null,
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
        frozen: newFrozenPath,
      };
      await saveTestAndVariants(updatedTestDetails);
      setFrozenPagePath(newFrozenPath);
      toast.success('Test frozen state updated successfully!');
    } catch (error) {
      console.error('Error updating frozen state:', error.response ? error.response.data : error.message);
      toast.error('Error updating frozen state. Please try again.');
    } finally {
      setLoadingSave(false);
      queryClient.invalidateQueries(['testData', test_id]);
    }
  };

  // Handler for saving changes
  const handleSave = async () => {
    if (!validateDates()) return;

    // Validate that we have at least one variant with a URL
    const validVariants = testVariants.filter(variant => variant.full_url && variant.full_url.trim() !== '');
    if (validVariants.length === 0) {
      toast.error('At least one variant with a valid URL is required');
      return;
    }

    setLoadingSave(true);
    try {
      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        status: testStatus,
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0,
        description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null, // This will be null for new variants, causing them to be created
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
        frozen: frozenPagePath,
      };
      console.log('Payload to update test and variants:', updatedTestDetails);
      const previousImpressionLimit = testDetails.impression_limit || 0;
      const difference = impressionLimit - previousImpressionLimit;
      if (difference > 0 && difference > maxImpressions) {
        toast.error('Insufficient available impressions to increase the limit.');
        setLoadingSave(false);
        return;
      }
      if (difference !== 0) {
        const action = difference > 0 ? 'add' : 'subtract';
        await updateProjectImpressions({ projectId, impressionLimit: Math.abs(difference), action });
      }

      // Check if test status is changing to active/inactive to trigger cache refresh
      const previousStatus = testDetails?.status;
      const isStatusChangingToActive = previousStatus !== 'active' && testStatus === 'active';
      const isStatusChangingToInactive = (previousStatus === 'active' || previousStatus === 'in progress') && testStatus === 'inactive';

      await saveTestAndVariants(updatedTestDetails);

      // Refresh caches if test status changed
      if (isStatusChangingToActive) {
        try {
          if (refreshCacheForTestActivation && refreshCacheForTestActivation.mutateAsync) {
            await refreshCacheForTestActivation.mutateAsync({
              testId: test_id,
              websiteId: website_id
            });
            console.log('Cache refreshed successfully for test activation');
          } else {
            console.warn('Cache activation function not available');
          }
        } catch (cacheError) {
          console.error('Cache refresh failed:', cacheError);
          // Silently handle cache refresh failure during save
        }
      } else if (isStatusChangingToInactive) {
        try {
          if (refreshCacheForTestDeactivation && refreshCacheForTestDeactivation.mutateAsync) {
            await refreshCacheForTestDeactivation.mutateAsync({
              testId: test_id,
              websiteId: website_id
            });
            console.log('Cache refreshed successfully for test deactivation');
          } else {
            console.warn('Cache deactivation function not available');
          }
        } catch (cacheError) {
          console.error('Cache refresh failed:', cacheError);
          // Silently handle cache refresh failure during save
        }
      }

      toast.success('All changes saved successfully!');
    } catch (error) {
      console.error('Error saving test details and variants:', error.response ? error.response.data : error.message);
      toast.error('Error saving test. Please try again.');
    } finally {
      setLoadingSave(false);
      queryClient.invalidateQueries(['testData', test_id]);
      queryClient.invalidateQueries(['variantData', test_id]);
      queryClient.invalidateQueries(['allTestData', test_id]); // Refresh aggregated data
    }
  };

  // Combined save function for test details and targeting rules
  const handleSaveAll = async () => {
    if (!validateDates()) return;

    // Validate that we have at least one variant with a URL
    const validVariants = testVariants.filter(variant => variant.full_url && variant.full_url.trim() !== '');
    if (validVariants.length === 0) {
      toast.error('At least one variant with a valid URL is required');
      return;
    }

    setLoadingSave(true);
    try {
      // First save test details and variants
      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        status: testStatus,
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0,
        description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null, // This will be null for new variants, causing them to be created
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
      };

      console.log('Payload to save test and variants:', updatedTestDetails);
      const previousImpressionLimit = testDetails.impression_limit || 0;
      const difference = impressionLimit - previousImpressionLimit;

      if (difference > 0 && difference > maxImpressions) {
        toast.error('Insufficient available impressions to increase the limit.');
        setLoadingSave(false);
        return;
      }

      if (difference !== 0) {
        const action = difference > 0 ? 'add' : 'subtract';
        await updateProjectImpressions({ projectId, impressionLimit: Math.abs(difference), action });
      }

      // Check if test status is changing to active/inactive to trigger cache refresh
      const previousStatus = testDetails?.status;
      const isStatusChangingToActive = previousStatus !== 'active' && testStatus === 'active';
      const isStatusChangingToInactive = (previousStatus === 'active' || previousStatus === 'in progress') && testStatus === 'inactive';

      await saveTestAndVariants(updatedTestDetails);

      // Refresh caches if test status changed
      if (isStatusChangingToActive) {
        try {
          if (refreshCacheForTestActivation && refreshCacheForTestActivation.mutateAsync) {
            await refreshCacheForTestActivation.mutateAsync({
              testId: test_id,
              websiteId: website_id
            });
            console.log('Cache refreshed successfully for test activation');
          } else {
            console.warn('Cache activation function not available');
          }
        } catch (cacheError) {
          console.error('Cache refresh failed:', cacheError);
          // Silently handle cache refresh failure during save
        }
      } else if (isStatusChangingToInactive) {
        try {
          if (refreshCacheForTestDeactivation && refreshCacheForTestDeactivation.mutateAsync) {
            await refreshCacheForTestDeactivation.mutateAsync({
              testId: test_id,
              websiteId: website_id
            });
            console.log('Cache refreshed successfully for test deactivation');
          } else {
            console.warn('Cache deactivation function not available');
          }
        } catch (cacheError) {
          console.error('Cache refresh failed:', cacheError);
          // Silently handle cache refresh failure during save
        }
      }

      // Then save targeting rules if ref is available
      let rulesSuccessfullySaved = false;
      if (targetingRulesRef && targetingRulesRef.current && targetingRulesRef.current.saveRules) {
        try {
          await targetingRulesRef.current.saveRules();
          rulesSuccessfullySaved = true;
        } catch (rulesError) {
          console.error('Error saving targeting rules:', rulesError);
        }
      }

      // Single success toast
      toast.success('All changes saved successfully!');
    } catch (error) {
      console.error('Error saving test details and variants:', error.response ? error.response.data : error.message);
      toast.error('Error saving test. Please try again.');
    } finally {
      setLoadingSave(false);
      queryClient.invalidateQueries(['testData', test_id]);
      queryClient.invalidateQueries(['variantData', test_id]);
      queryClient.invalidateQueries(['allTestData', test_id]); // Refresh aggregated data
    }
  };

  // Handler for starting test
  const handleFormSubmit = async () => {
    if (!validateDates()) return false;
    if (trafficPercentage < 1) {
      toast.error('Traffic percentage cannot be less than 1%');
      return false;
    }
    if (!startDate || !endDate) {
      toast.error('Both start and end dates are required');
      return false;
    }
    if (impressionLimit < 100) {
      toast.error('Impression limit cannot be less than 100');
      return false;
    }

    // Validate that we have at least one variant with a URL
    const validVariants = testVariants.filter(variant => variant.full_url && variant.full_url.trim() !== '');
    if (validVariants.length === 0) {
      toast.error('At least one variant with a valid URL is required to start the test');
      return false;
    }

    setLoadingStart(true);
    setRecentlyStartedTest(true); // Mark that we recently started a test
    try {
      // Determine status based on start date
      const currentDate = new Date();
      const testStartDate = startDate ? new Date(startDate) : currentDate;
      const shouldStartImmediately = testStartDate <= currentDate;

      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0,
        status: shouldStartImmediately ? 'active' : 'in progress',
        description: description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null, // This will be null for new variants, causing them to be created
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
      };
      console.log('Payload to start test and variants:', updatedTestDetails);
      const previousImpressionLimit = testDetails.impression_limit || 0;
      const difference = impressionLimit - previousImpressionLimit;
      if (difference > 0 && difference > maxImpressions) {
        toast.error('Insufficient available impressions to increase the limit.');
        setLoadingStart(false);
        return;
      }
      if (difference !== 0) {
        const action = difference > 0 ? 'add' : 'subtract';
        await updateProjectImpressions({ projectId, impressionLimit: Math.abs(difference), action });
      }
      await saveTestAndVariants(updatedTestDetails);

      // Refresh all caches for test activation (silently)
      try {
        if (refreshCacheForTestActivation && refreshCacheForTestActivation.mutateAsync) {
          await refreshCacheForTestActivation.mutateAsync({
            testId: test_id,
            websiteId: website_id
          });
          console.log('Cache refreshed successfully for test activation');
        } else {
          console.warn('Cache activation function not available');
        }
      } catch (cacheError) {
        console.error('Cache refresh failed:', cacheError);
        // Silently handle cache refresh failure
      }

      // Save targeting rules before starting the test (silently)
      let rulesSuccessfullySaved = false;
      if (targetingRulesRef && targetingRulesRef.current && targetingRulesRef.current.saveRules) {
        try {
          await targetingRulesRef.current.saveRules();
          rulesSuccessfullySaved = true;
        } catch (rulesError) {
          console.error('Error saving targeting rules:', rulesError);
          // Silently handle targeting rules failure
        }
      }

      // Single success toast at the end
      if (shouldStartImmediately) {
        toast.success('Test started successfully!');
      } else {
        toast.success('Test scheduled successfully! It will start automatically on the specified date.');
      }
    } catch (error) {
      console.error('Error starting test:', error.response ? error.response.data : error.message);
      toast.error('Error starting test. Please try again.');
      setRecentlyStartedTest(false); // Clear the flag on error
    } finally {
      setLoadingStart(false);
      // Invalidate all queries to refresh data
      queryClient.invalidateQueries(['testData', test_id]);
      queryClient.invalidateQueries(['variantData', test_id]);
      queryClient.invalidateQueries(['allTestData', test_id]); // Refresh aggregated data

      // Additional refresh after a short delay to handle Analytics Engine sync
      setTimeout(() => {
        queryClient.invalidateQueries(['allTestData', test_id]);
        queryClient.invalidateQueries(['testData', test_id]); // Also refresh direct test data
        console.log('[useTestDetails] Delayed query invalidation for Analytics Engine sync');
      }, 2000);

      // Clear the recently started flag after a delay to allow data to sync
      setTimeout(() => {
        setRecentlyStartedTest(false);
        console.log('[useTestDetails] Cleared recentlyStartedTest flag');
      }, 5000); // 5 seconds should be enough for data to sync
    }
  };

  // Adding new variant
  const handleAddOption = () => {
    const newVariantIndex = testVariants.length + 1;
    const newVariantData = {
      tempId: uuidv4(),
      test_id,
      variant_name: `Variant ${newVariantIndex}`,
      full_url: '',
      page_path: '',
      created_at: new Date().toISOString(),
      isNew: true,
    };
    setTestVariants((prev) => [...prev, newVariantData]);
  };

  // Removing variant
  const handleRemoveOption = (variantId) => {
    setTestVariants((prev) =>
      prev.filter(
        (variant) =>
          variant.variant_id !== variantId && variant.tempId !== variantId
      )
    );
    setVariantsToDelete((prev) => [...prev, variantId]);
  };

  // Changing variant name
  const handleChangeOptionName = (variantId, newName) => {
    setTestVariants((prev) =>
      prev.map((variant) =>
        variant.variant_id === variantId || variant.tempId === variantId
          ? { ...variant, variant_name: newName }
          : variant
      )
    );
  };

  // Editing variant in builder (Builder)
  const handleEditInBuilder = (optionId) => {
    const builderUrl = `${testDetails.page_path}?optionId=${optionId}`;
    toast.success('Redirecting to Builder URL...');
    window.open(builderUrl, '_blank');
  };

  // Pausing test
  const handlePauseTest = async () => {
    setLoadingSave(true);
    try {
      // First, set the test status to 'pausing' to indicate user intent
      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        status: 'pausing',
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0, // Keep current impression_limit for scheduler to handle properly
        description: description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null,
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
      };

      console.log('Payload to pause test and variants:', updatedTestDetails);

      // Save the 'pausing' status first
      await saveTestAndVariants(updatedTestDetails);

      // Refresh all caches for test deactivation
      try {
        if (refreshCacheForTestDeactivation && refreshCacheForTestDeactivation.mutateAsync) {
          await refreshCacheForTestDeactivation.mutateAsync({
            testId: test_id,
            websiteId: website_id
          });
          console.log('Cache refreshed successfully for test deactivation');
        } else {
          console.warn('Cache deactivation function not available');
        }
      } catch (cacheError) {
        console.error('Cache refresh failed:', cacheError);
        // Don't fail the test stop if cache refresh fails
        console.warn('Test is being stopped, but cache refresh failed. Some updates may take time to propagate.');
      }

      // Then trigger force stop via API to handle impressions transfer immediately
      try {
        const response = await axios.post(`/api/tests/${test_id}/force-stop`);
        console.log('Force stop result:', response.data);

        toast.success('Test stopped successfully and impressions transferred to project.');
      } catch (forceStopError) {
        console.error('Force stop failed, scheduler will handle it:', forceStopError);
        toast.success('Test stopping - scheduler will process final impression counts shortly.');
      }
    } catch (error) {
      console.error('Error stopping test:', error.response ? error.response.data : error.message);
      toast.error('Error stopping test. Please try again.');
    } finally {
      setLoadingSave(false);
      queryClient.invalidateQueries(['testData', test_id]);
      queryClient.invalidateQueries(['variantData', test_id]);
      queryClient.invalidateQueries(['allTestData', test_id]); // Refresh aggregated data
    }
  };

  // Handling tab switching
  const handleTabClick = (key) => {
    // Only show test tab for inactive tests
    if (key === 'test' && (testStatus === 'active' || testStatus === 'in progress')) {
      toast.error('Test verification is only available for inactive tests.');
      return;
    }

    // Save the active tab to localStorage with test ID to remember user's preference
    localStorage.setItem(`activeTab_${test_id}`, key);

    setActiveTab(key);
  };

  // Handler for saving description only
  const handleSaveDescription = async () => {
    setLoadingSave(true);
    try {
      const updatedTestDetails = {
        test_id,
        start_date: startDate ? new Date(startDate).toISOString().split('T')[0] : null,
        end_date: endDate ? new Date(endDate).toISOString().split('T')[0] : null,
        status: testStatus,
        traffic_percentage: trafficPercentage ? parseInt(trafficPercentage, 10) : 0,
        impression_limit: impressionLimit ? parseInt(impressionLimit, 10) : 0,
        description: description,
        variants: testVariants.map((variant) => ({
          variant_id: variant.variant_id || null,
          name: variant.variant_name,
          full_url: processVariantUrl(website.domain, variant.full_url).full_url,
          page_path: processVariantUrl(website.domain, variant.full_url).page_path,
        })),
        variants_to_delete: variantsToDelete,
        frozen: frozenPagePath,
      };

      console.log('Payload to update test description:', updatedTestDetails);
      await saveTestAndVariants(updatedTestDetails);
      toast.success('Notes saved successfully!');
    } catch (error) {
      console.error('Error saving test description:', error.response ? error.response.data : error.message);
      toast.error('Error saving description. Please try again.');
    } finally {
      setLoadingSave(false);
      queryClient.invalidateQueries(['testData', test_id]);
    }
  };

  // Handler for deleting test
  const handleDeleteTest = async () => {
    if (testStatus !== 'inactive') {
      toast.error('Only inactive tests can be deleted');
      return;
    }

    setLoadingSave(true);
    try {
      const response = await axios.delete(`/api/tests/${test_id}`);

      if (response.status === 200) {
        toast.success('Test deleted successfully!');
        // Navigate back to the project dashboard
        window.location.href = `/dashboard/${testDetails.project_id}`;
      }
    } catch (error) {
      console.error('Error deleting test:', error.response ? error.response.data : error.message);
      if (error.response?.status === 403) {
        toast.error('You do not have permission to delete this test');
      } else if (error.response?.status === 400) {
        toast.error('Cannot delete active or in-progress tests');
      } else {
        toast.error('Error deleting test. Please try again.');
      }
    } finally {
      setLoadingSave(false);
    }
  };

  return {
    testDetails,
    testVariants,
    setTestVariants,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    trafficPercentage,
    setTrafficPercentage,
    impressionLimit,
    setImpressionLimit,
    description,
    setDescription,
    maxImpressions,
    website,
    handleSave,
    handleSaveAll,
    handleSaveDescription,
    handleDeleteTest,
    handleFormSubmit,
    handleAddOption,
    handleRemoveOption,
    handleChangeOptionName,
    handleEditInBuilder,
    handlePauseTest,
    loadingSave,
    loadingStart,
    activeTab,
    handleTabClick,
    userRole,
    testStatus,
    isLoadingAggregatedData,
    isLoadingDirectData,
    aggregatedData,
    handleAnalysisUpdate: () => queryClient.invalidateQueries(['testData', test_id]),
    frozenPagePath,
    handleFreezeToggle,
    isRefreshingCache: isRefreshing, // Add cache refreshing state
    recentlyStartedTest, // Add recently started test flag
  };
};

export default useTestDetails;
