import React, { useRef, useEffect } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import TestForm from '../components/forms/TestForm';
import TestResults from './TestResults';
import Loading from '../components/ui/Loading';
import AiAnalysis from './AiAnalysis';
import Button from '../components/ui/Button';
import Sidebar from '../components/ui/Sidebar';
import useTestDetails from '../hooks/useTestDetails';
import { useCurrentProject } from '../contexts/CurrentProjectContext';
import { handleExportReport } from '../utils/exportUtils';
import Card from '../components/ui/Card';
import toast from 'react-hot-toast';
import useFreshData from '../hooks/useFreshData';

const TestDetails = () => {
  const targetingRulesRef = useRef();
  const { website_id, test_id } = useParams();
  const { setCurrentProjectInfo } = useCurrentProject();
  const { invalidateTestData, refetchTestData } = useFreshData();


  const {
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
    maxImpressions,
    website,
    handleSave,
    handleSaveAll,
    handleFormSubmit,
    handleAddOption,
    handleRemoveOption,
    handleChangeOptionName,
    handleEditInBuilder,
    handlePauseTest,
    loadingSave,
    loadingStart,
    isRefreshingCache,
    activeTab,
    handleTabClick,
    userRole,
    testStatus,
    isLoadingAggregatedData,
    isLoadingDirectData,
    aggregatedData, // aggregated data (will contain realtime data, if reportMode === 'realtime')
    handleAnalysisUpdate,
    frozenPagePath,
    handleFreezeToggle,
    reportMode, // can be used for debugging
    description,
    setDescription,
    handleSaveDescription,
    handleDeleteTest,
    recentlyStartedTest,
  } = useTestDetails(targetingRulesRef);

  // Force fresh data on component mount to avoid stale cache issues
  useEffect(() => {
    if (test_id) {
      console.log('[TestDetails] Invalidating cache for fresh data on mount');
      invalidateTestData(test_id);
    }
  }, [test_id, invalidateTestData]);

  // Set current project info in context when testDetails is available
  useEffect(() => {
    if (testDetails?.project_id && testDetails?.project_name) {
      setCurrentProjectInfo(testDetails.project_id, testDetails.project_name);
    }
  }, [testDetails?.project_id, testDetails?.project_name, setCurrentProjectInfo]);

  if (isLoadingAggregatedData || isLoadingDirectData) {
    return <Loading />;
  }

  // Show loading if we recently started a test and data is still syncing
  if (recentlyStartedTest && !testDetails) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-lg font-medium text-gray-700">Test is starting...</p>
          <p className="text-sm text-gray-500 mt-2">Please wait while we sync the data</p>
        </div>
      </div>
    );
  }

  if (!testDetails) {
    return <Loading />;
  }

  const sidebarMenuItems = [
    { key: 'settings', label: 'Settings', icon: 'settings' },
    { key: 'details', label: 'Test Results', icon: 'info' },
    { key: 'instructions', label: 'Instructions', icon: 'help' },
    { key: 'export', label: 'Export', icon: 'file_download' },
    { key: 'description', label: 'Notes', icon: 'description' },
    ...(testStatus === 'inactive' ? [
      { key: 'delete', label: 'Delete Test', icon: 'delete' }
    ] : [])
  ]; return (
    <div className='w-full'>
      <div className="flex bg-white bg-opacity-50 backdrop-blur-sm shadow-sm sticky top-0 z-[12] px-4 -mx-4">
        <div className="w-[94rem] max-w-full py-2 mx-auto flex flex-col md:flex-row gap-2 items-center md:justify-between">
          <div className="flex flex-row gap-2">
            <NavLink to={`/dashboard/${testDetails.project_id}`} className="flex items-center gap-2">
              <span className="text-sm font-semibold">{testDetails.project_name}</span>
            </NavLink>
            <span className="material-symbols-outlined text-[16px] text-gray-500">arrow_right</span>
            <NavLink to={`/dashboard/${testDetails.project_id}?website=${testDetails.website_id}`} className="flex items-center gap-2">
              <span className="text-sm font-semibold">{testDetails.website_name}</span>
            </NavLink>
            <span className="material-symbols-outlined text-[16px] text-gray-500">arrow_right</span>
            <span className="text-sm">{testDetails.name}</span>
          </div>
          <div className="flex gap-4 items-center">
            {/* Refresh Button */}
            <button
              onClick={() => {
                console.log('[TestDetails] Manual refresh triggered');
                invalidateTestData(test_id);
                refetchTestData(test_id);
                toast.success('Data refreshed');
              }}
              disabled={isLoadingAggregatedData || isLoadingDirectData}
              className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              title="Refresh data"
            >
              <span className={`material-symbols-outlined text-[16px] ${isLoadingAggregatedData || isLoadingDirectData ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span className="text-xs">Refresh</span>
            </button>

            {/* Test Status Badge */}
            {testStatus === 'active' && (
              <div className="flex items-center gap-2 py-1 px-4 rounded-lg">
                <span className="w-[8px] h-[8px] rounded-full bg-green-500"></span>
                <span className="text-green-500 text-sm">Active</span>
              </div>
            )}
            {testStatus === 'inactive' && (
              <div className="flex items-center gap-2 py-2 px-6 rounded-full">
                <span className="w-[8px] h-[8px] rounded-full bg-gray-500"></span>
                <span>Inactive</span>
              </div>
            )}
            {(testStatus === 'paused' || testStatus === 'pausing') && (
              <div className="flex items-center gap-2 border border-gray-300 py-2 px-6 rounded-full">
                <span className="w-[8px] h-[8px] rounded-full bg-red-500"></span>
                <span>{testStatus === 'pausing' ? 'Stopping...' : 'Stopped'}</span>
              </div>
            )}
            {testStatus === 'in progress' && (
              <div className="flex items-center gap-2 border border-gray-300 py-2 px-6 rounded-full">
                <span className="w-[8px] h-[8px] rounded-full bg-blue-500"></span>
                <span>In Progress</span>
              </div>
            )}

            {/* Action Buttons */}
            {userRole !== 'viewer' && (
              <div className="flex gap-2">
                {(testStatus === "active" || testStatus === "in progress") && (
                  <Button
                    type="button"
                    onClick={handlePauseTest}
                    disabled={loadingSave || isRefreshingCache || testStatus === 'pausing'}
                    className="text-sm bg-red-500 hover:bg-red-700 border-red-600 text-white py-1 px-3 rounded"
                  >
                    {loadingSave || isRefreshingCache || testStatus === 'pausing' ? 'Stopping...' : 'Stop Test'}
                  </Button>
                )}
                {(testStatus === "inactive" || testStatus === 'paused') && (
                  <>
                    <Button
                      type="button"
                      onClick={handleSaveAll}
                      disabled={loadingSave || isRefreshingCache || testStatus === 'pausing'}
                    >
                      {loadingSave || isRefreshingCache || testStatus === 'pausing' ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                      type="button"
                      onClick={handleFormSubmit}
                      disabled={loadingStart || isRefreshingCache || testStatus === 'pausing'}
                      className="text-sm bg-blue-500 hover:bg-blue-700 text-white py-1 px-3 rounded"
                    >
                      {loadingStart || isRefreshingCache || testStatus === 'pausing' ? 'Starting...' : 'Save All & Start Test'}
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] w-[94rem] max-w-full mx-auto mt-8 gap-4">
        <Sidebar
          menuItems={sidebarMenuItems.map((item) => ({
            ...item,
            onClick: () => handleTabClick(item.key),
          }))}
          activeTab={activeTab}
        />
        <div className="relative">
          {/* Loading overlay when test is starting */}
          {loadingStart && (
            <div className="absolute inset-0 bg-white bg-opacity-75 backdrop-blur-sm z-10 flex items-center justify-center rounded-lg">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
                <p className="text-lg font-medium text-gray-700">Starting test...</p>
                <p className="text-sm text-gray-500 mt-2">Please wait while we configure everything</p>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <TestForm
              testDetails={testDetails}
              testStatus={testStatus}
              testVariants={testVariants}
              setTestVariants={setTestVariants}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
              trafficPercentage={trafficPercentage}
              setTrafficPercentage={setTrafficPercentage}
              impressionLimit={impressionLimit}
              setImpressionLimit={setImpressionLimit}
              maxImpressions={maxImpressions}
              website={website}
              handleSave={handleSave}
              handleFormSubmit={handleFormSubmit}
              handleAddOption={handleAddOption}
              handleRemoveOption={handleRemoveOption}
              handleChangeOptionName={handleChangeOptionName}
              handleEditInBuilder={handleEditInBuilder}
              handlePauseTest={handlePauseTest}
              role={userRole}
              loadingSave={loadingSave}
              loadingStart={loadingStart}
              isRefreshingCache={isRefreshingCache}
              frozenPagePath={frozenPagePath}
              handleFreezeToggle={handleFreezeToggle}
              targetingRulesRef={targetingRulesRef}
            />
          )}
          {activeTab === 'details' && (
            <>
              <TestResults
                testDetails={testDetails}
                role={userRole}
                testVariants={testVariants}
                testId={testDetails.test_id}
                testStatus={testStatus}
                startDate={startDate}
                endDate={endDate}
                maxImpressions={maxImpressions}
                impressionLimit={impressionLimit}
                aggregatedDataResponse={aggregatedData}
                isLoadingAllVariants={isLoadingAggregatedData}
              />
            </>
          )}
          {activeTab === 'instructions' && (
            <Card title="Integration Instructions">
              <div style={{ whiteSpace: "pre-wrap" }} className='text-sm flex flex-col items-start justify-start'>
                <div className='-mt-2 mb-8 w-full'>
                  <a href='https://docs.splithub.io/integration/' target='_blank' rel='noreferrer' className='text-blue-500 w-full flex flex-row justify-start items-center'>
                    <span className="material-symbols-outlined text-[16px] mr-1">info</span>
                    How to Integrate
                  </a>
                </div>

                <h2 className='text-lg font-semibold'>Integration script</h2>
                <p className='mb-4'>
                  Copy the following script and add it to the <code>&lt;head&gt;</code> of your HTML:
                </p>

                <div className='relative w-full mb-4'>
                  <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-sm overflow-x-auto">
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                      {`<!-- SplitHub -->
<script>
    window.SplithubConfig = window.SplithubConfig || {};
    window.SplithubConfig.version = '${website_id}';
    // IMPORTANT: Don't change the following line - it initializes SplitHub correctly
    window.SplithubConfig.CLICK = "checkout"; // Optional: customize this to track specific links (e.g., "checkout", "signup", etc.)
</script>
<script async src="https://files.splithub.io/sh-full.min.js" id="splithub"></script>
<!-- End SplitHub -->`}
                    </pre>
                  </div>
                  <button
                    onClick={() => {
                      const integrationScript = `<!-- SplitHub -->
<script>
    window.SplithubConfig = window.SplithubConfig || {};
    window.SplithubConfig.version = '${website_id}';
    // IMPORTANT: Don't change the following line - it initializes SplitHub correctly
    window.SplithubConfig.CLICK = "checkout"; // Optional: customize this to track specific links (e.g., "checkout", "signup", etc.)
</script>
<script async src="https://files.splithub.io/sh-full.min.js" id="splithub"></script>
<!-- End SplitHub -->`;
                      navigator.clipboard.writeText(integrationScript).then(() => {
                        toast.success('Copied to clipboard');
                      }, () => {
                        toast.error('Failed to copy to clipboard');
                      });
                    }}
                    className="bg-gray-500 p-0 border-0 outline-none flex justify-center items-center w-[32px] h-[32px] rounded-lg m-0 absolute top-2 right-2 z-10 opacity-50 hover:opacity-95"
                  >
                    <span className="material-symbols-outlined text-[18px] text-white">
                      copy_all
                    </span>
                  </button>
                </div>

                <button
                  onClick={() => {
                    const integrationScript = `<!-- SplitHub -->
<script>
    window.SplithubConfig = window.SplithubConfig || {};
    window.SplithubConfig.version = '${website_id}';
    // IMPORTANT: Don't change the following line - it initializes SplitHub correctly
    window.SplithubConfig.CLICK = "checkout"; // Optional: customize this to track specific links (e.g., "checkout", "signup", etc.)
</script>
<script async src="https://files.splithub.io/sh-full.min.js" id="splithub"></script>
<!-- End SplitHub -->`;
                    navigator.clipboard.writeText(integrationScript).then(() => {
                      toast.success('Copied to clipboard');
                    }, () => {
                      toast.error('Failed to copy to clipboard');
                    });
                  }}
                  className="bg-blue-500 mt-4 text-white border hover:bg-blue-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    copy_all
                  </span>
                  Copy Integration Script
                </button>

                <div className='block h-[1px] w-full bg-gray-200 mt-6 mb-6'></div>

                <h2 className='text-lg font-semibold'>Trigger event</h2>
                <p className='mb-4'>
                  Copy the following conversion tracking script and add it to your pages where conversions occur:
                </p>

                <div className='relative w-full mb-4'>
                  <div className="bg-gray-900 text-gray-100 p-4 rounded-lg font-mono text-sm overflow-x-auto">
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                      {`<!-- SplitHub Conversion -->
<script type="text/javascript">
    splithub.conversion({
        website_id: '${website_id}'
    });
</script>
<!-- End SplitHub Conversion -->`}
                    </pre>
                  </div>
                  <button
                    onClick={() => {
                      const conversionScript = `<!-- SplitHub Conversion -->
<script type="text/javascript">
    splithub.conversion({
        website_id: '${website_id}'
    });
</script>
<!-- End SplitHub Conversion -->`;
                      navigator.clipboard.writeText(conversionScript).then(() => {
                        toast.success('Copied to clipboard');
                      }, () => {
                        toast.error('Failed to copy to clipboard');
                      });
                    }}
                    className="bg-gray-500 p-0 border-0 outline-none flex justify-center items-center w-[32px] h-[32px] rounded-lg m-0 absolute top-2 right-2 z-10 opacity-50 hover:opacity-95"
                  >
                    <span className="material-symbols-outlined text-[18px] text-white">
                      copy_all
                    </span>
                  </button>
                </div>

                <button
                  onClick={() => {
                    const conversionScript = `<!-- SplitHub Conversion -->
<script type="text/javascript">
    splithub.conversion({
        website_id: '${website_id}'
    });
</script>
<!-- End SplitHub Conversion -->`;
                    navigator.clipboard.writeText(conversionScript).then(() => {
                      toast.success('Copied to clipboard');
                    }, () => {
                      toast.error('Failed to copy to clipboard');
                    });
                  }}
                  className="bg-blue-500 mt-4 text-white border hover:bg-blue-600 font-normal rounded-lg text-sm px-8 py-2.5 text-center flex justify-center items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    copy_all
                  </span>
                  Copy Conversion Script
                </button>

                <div className='mt-8 mb-0 w-full'>
                  <h2 className='text-lg font-semibold'>Direct Link Registration</h2>
                  <p className='mb-4'>
                    Under each variant you can find a "<b>Direct link:</b>" for direct registration of an impression.
                    This link can be used, for example, in Google or Facebook ads to leverage their algorithms for A/B split testing and to register the impression in the Splithub dashboard.
                    The link contains a unique <b>sh_id</b> for each variant.
                  </p>
                </div>

                <div className='mt-4 mb-0 w-full'>
                  <h2 className='text-lg font-semibold'>Test Creation Configuration</h2>
                  <p className='mb-2'>
                    You can find a block with the configuration on the test creation form. This configuration can be used with our JavaScript or npm libraries to run split functions in your app, helping to boost response for redirects.
                  </p>
                  <a href='https://splithub.io/builder' target='_blank' rel='noreferrer' className='text-blue-500 w-full flex flex-row justify-start items-center'>
                    Read More
                  </a>
                </div>
              </div>
            </Card>
          )}
          {activeTab === 'ai' && (
            <div className="mb-4">
              <AiAnalysis
                testId={testDetails.test_id}
                aiResults={testDetails.ai_results}
                totalImpressions={maxImpressions}
                aggregatedData={aggregatedData}
                role={userRole}
                onAnalysisUpdate={handleAnalysisUpdate}
              />
            </div>
          )}
          {activeTab === 'export' && (
            <div>
              {userRole !== 'viewer' ? (
                <Card title="Export">
                  <div className="flex gap-4">
                    <Button
                      buttonType="dark"
                      onClick={() => handleExportReport(aggregatedData, 'csv')}
                    >
                      Export Report CSV
                    </Button>
                    <Button
                      buttonType="dark"
                      onClick={() => handleExportReport(aggregatedData, 'xls')}
                    >
                      Export Report XLS
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card title="Export">
                  <div className="text-center text-gray-500 mb-4">
                    You do not have permission to export data
                  </div>
                </Card>
              )}
            </div>
          )}
          {activeTab === 'description' && (
            <Card title="Notes">
              <div className="space-y-4">
                <div>
                  <textarea
                    value={description || ''}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter a description for this test..."
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-vertical"
                    rows={6}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={handleSaveDescription}
                    disabled={loadingSave}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {loadingSave ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Saving...
                      </>
                    ) : (
                      'Save Notes'
                    )}
                  </button>
                </div>
              </div>
            </Card>
          )}
          {activeTab === 'delete' && testStatus === 'inactive' && (
            <Card title="Delete Test">
              <div className="space-y-4">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <span className="material-symbols-outlined text-red-500 text-xl mt-0.5">
                      warning
                    </span>
                    <div>
                      <h3 className="text-red-800 font-medium text-sm">
                        Warning: This action cannot be undone
                      </h3>
                      <p className="text-red-700 text-sm mt-1">
                        Deleting this test will permanently remove all test data, variants, and results.
                        This action is ONLY available for INACTIVE tests.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-2">Test Information:</h4>
                  <div className="text-sm text-gray-600 space-y-1">
                    <p><strong>Test Name:</strong> {testDetails?.name}</p>
                    <p><strong>Status:</strong> {testStatus}</p>
                    <p><strong>Variants:</strong> {testVariants?.length || 0}</p>
                    <p><strong>Total Impressions:</strong> {aggregatedData?.global_statistics?.total_impressions || 0}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t">
                  <p className="text-sm text-gray-500">
                    Only INACTIVE tests can be deleted. Only admin/editor users can delete tests.
                  </p>
                  <button
                    onClick={handleDeleteTest}
                    disabled={loadingSave || userRole === 'viewer' || testStatus !== 'inactive'}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {loadingSave ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Deleting...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-sm">delete</span>
                        Delete Test
                      </>
                    )}
                  </button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default TestDetails;
