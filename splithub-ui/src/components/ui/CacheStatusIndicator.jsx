import React, { useState } from 'react';
import { useComprehensiveCache } from '../../hooks/useComprehensiveCache';
import Button from './Button';

const CacheStatusIndicator = ({ websiteId, testId, className = '' }) => {
  const {
    handleWebsiteRefresh,
    handleTestActivation,
    handleTestDeactivation,
    checkCacheStatus,
    isRefreshing
  } = useComprehensiveCache();

  const [cacheStatusData, setCacheStatusData] = useState(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const handleRefreshWebsiteCache = () => {
    handleWebsiteRefresh(websiteId);
  };

  const handleRefreshTestActivationCache = () => {
    handleTestActivation(testId);
  };

  const handleRefreshTestDeactivationCache = () => {
    handleTestDeactivation(testId);
  };

  const handleGetCacheStatus = async () => {
    setIsCheckingStatus(true);
    try {
      const statusData = await checkCacheStatus({ websiteId, testId });
      setCacheStatusData(statusData);
    } catch (error) {
      console.error('Failed to get cache status:', error);
      setCacheStatusData(null);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  return (
    <div className={`flex flex-col gap-2 p-4 border rounded-lg bg-gray-50 ${className}`}>
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px] text-blue-600">cached</span>
        <h3 className="text-lg font-semibold">Cache Management</h3>
        {(isRefreshing || isCheckingStatus) && (
          <div className="flex items-center gap-1 text-sm text-blue-600">
            <span className="material-symbols-outlined text-[16px] animate-spin">refresh</span>
            <span>{isCheckingStatus ? 'Checking status...' : 'Refreshing...'}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={handleRefreshWebsiteCache}
          disabled={isRefreshing || isCheckingStatus}
          className="text-sm bg-blue-500 hover:bg-blue-600 text-white"
        >
          Refresh Website Cache
        </Button>

        {testId && (
          <>
            <Button
              onClick={handleRefreshTestActivationCache}
              disabled={isRefreshing || isCheckingStatus}
              className="text-sm bg-green-500 hover:bg-green-600 text-white"
            >
              Test Activation Cache
            </Button>

            <Button
              onClick={handleRefreshTestDeactivationCache}
              disabled={isRefreshing || isCheckingStatus}
              className="text-sm bg-red-500 hover:bg-red-600 text-white"
            >
              Test Deactivation Cache
            </Button>
          </>
        )}

        <Button
          onClick={handleGetCacheStatus}
          disabled={isRefreshing || isCheckingStatus}
          className="text-sm bg-gray-500 hover:bg-gray-600 text-white"
        >
          {isCheckingStatus ? 'Checking...' : 'Get Cache Status'}
        </Button>
      </div>

      {cacheStatusData && (
        <div className="mt-2 p-2 bg-white rounded text-sm">
          <div className="font-medium">Cache Status:</div>
          <pre className="text-xs text-gray-600 mt-1">
            {JSON.stringify(cacheStatusData, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

export default CacheStatusIndicator;
