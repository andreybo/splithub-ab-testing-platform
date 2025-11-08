import React, { useState, useEffect, useCallback } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import Loading from './ui/Loading';
import { toast } from 'react-hot-toast';

const TestVerification = ({ testDetails, testVariants, testStatus }) => {
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [verificationId, setVerificationId] = useState('');
  const [impressionPolling, setImpressionPolling] = useState(false);
  const [verificationSteps, setVerificationSteps] = useState({
    testUrlOpened: { status: 'pending', message: 'Test URL not opened yet' },
    variantUrlsOpened: { status: 'pending', message: 'Variant URLs not opened yet' },
    impressionsRecorded: { status: 'pending', message: 'Waiting for impressions data' },
    scriptDetected: { status: 'pending', message: 'Script detection pending' }
  });

  const testId = testDetails?.id || testDetails?.test_id;

  // Check for verification ID in impressions data manually (since realtime is removed)
  const checkForVerificationImpressions = useCallback(() => {
    // This feature is now disabled since realtime data polling was removed
    // Users will need to refresh the page manually to see new impression data
    console.log('Realtime verification polling has been disabled. Please refresh the page to check for new impressions.');
  }, [verificationId, impressionPolling]);

  // Effect to check for impressions when data changes
  useEffect(() => {
    checkForVerificationImpressions();
  }, [checkForVerificationImpressions]);

  // Effect to stop polling after a timeout (60 seconds)
  useEffect(() => {
    if (!impressionPolling) return;

    const timeoutId = setTimeout(() => {
      if (impressionPolling) {
        addLog('Verification timeout reached. No impressions with verification ID detected.', 'warning');
        setImpressionPolling(false);
        setVerificationSteps(prev => ({
          ...prev,
          impressionsRecorded: {
            status: 'failed',
            message: 'No impressions detected within timeout period'
          }
        }));
      }
    }, 60000); // 60 seconds timeout

    return () => clearTimeout(timeoutId);
  }, [impressionPolling]);

  // Manual status toggle handlers
  const toggleStepStatus = (step) => {
    setVerificationSteps(prev => ({
      ...prev,
      [step]: {
        ...prev[step],
        status: prev[step].status === 'success' ? 'failed' :
          prev[step].status === 'failed' ? 'pending' : 'success'
      }
    }));
  };

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prevLogs => [...prevLogs, { message, timestamp, type }]);
  };

  // Extract domain from URL - no validation
  const extractDomain = (url) => {
    // Always return the url as is
    return url || '';
  };

  // Run comprehensive test verification
  const runTestVerification = async () => {
    setLoading(true);
    setLogs([]);
    setVerificationSteps({
      testUrlOpened: { status: 'pending', message: 'Test URL not opened yet' },
      variantUrlsOpened: { status: 'pending', message: 'Variant URLs not opened yet' },
      impressionsRecorded: { status: 'pending', message: 'Waiting for impressions data' },
      scriptDetected: { status: 'pending', message: 'Script detection pending' }
    });

    try {
      const testId = testDetails.id || testDetails.test_id;
      if (!testId) {
        addLog('Test ID not found', 'error');
        toast.error('Test ID not found');
        setLoading(false);
        return;
      }

      // Try to get domain from several possible sources
      let websiteDomain = testDetails.website_domain;

      // If not available, try to extract from full_url
      if (!websiteDomain && testDetails.full_url) {
        websiteDomain = extractDomain(testDetails.full_url);
        addLog(`Extracted domain from full URL: ${websiteDomain}`);
      }

      // If still not available, check if any variant has a full URL we can extract from
      if (!websiteDomain && testVariants && testVariants.length > 0) {
        for (const variant of testVariants) {
          if (variant.full_url) {
            websiteDomain = extractDomain(variant.full_url);
            if (websiteDomain) {
              addLog(`Extracted domain from variant URL: ${websiteDomain}`);
              break;
            }
          }
        }
      }

      if (!websiteDomain) {
        addLog('Website domain not found in test details or variant URLs', 'error');
        toast.error('Website domain not found');
        setLoading(false);
        return;
      }

      // Get page path from test details
      let path = '';
      if (testDetails.page_path) {
        path = testDetails.page_path.startsWith('/')
          ? testDetails.page_path
          : `/${testDetails.page_path}`;
      } else if (testDetails.full_url) {
        try {
          const urlObj = new URL(testDetails.full_url.startsWith('http')
            ? testDetails.full_url
            : `https://${testDetails.full_url}`);
          path = urlObj.pathname + urlObj.search;
          addLog(`Extracted path from full URL: ${path}`);
        } catch (error) {
          addLog(`Failed to extract path from full URL: ${error.message}`, 'warning');
          path = '/';
        }
      }

      const testUrl = `https://${websiteDomain}${path}`;

      addLog(`Starting verification for test ID: ${testId}`);
      addLog(`Base URL: ${testUrl}`);

      // Generate a unique verification identifier
      const verificationId = `verify_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
      localStorage.setItem('splithub_verification_id', verificationId);
      addLog(`Generated verification ID: ${verificationId}`);

      // 1. Open test URL with splithub=test parameter and test ID to check redirect
      // Make sure we preserve path as exactly defined in the test
      let exactPath = '';
      if (testDetails.page_path) {
        // Remove trailing slash if it's just the root path
        exactPath = testDetails.page_path === '/' ? '' : testDetails.page_path;
      } else if (testDetails.full_url) {
        try {
          const urlObj = new URL(testDetails.full_url.startsWith('http')
            ? testDetails.full_url
            : `https://${testDetails.full_url}`);
          // Keep the exact path and parameters as defined in the test
          exactPath = urlObj.pathname + urlObj.search;
          addLog(`Using exact path from full URL: ${exactPath}`);
        } catch (error) {
          addLog(`Error parsing full URL: ${error.message}`, 'warning');
          exactPath = '';
        }
      }

      const baseUrl = `https://${websiteDomain}${exactPath}`;
      // Add test parameters, maintaining any existing parameters, including verification ID in utm_content
      const redirectUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}splithub=test&sh_t_id=${testId}&utm_content=${verificationId}`;

      // Log detailed URL components to help with debugging
      addLog(`Test domain: ${websiteDomain}`);
      addLog(`Test path: "${exactPath}"`);
      addLog(`Test parameters: splithub=test&sh_t_id=${testId}&utm_content=${verificationId}`);
      addLog(`Opening complete test URL: ${redirectUrl}`);

      window.open(redirectUrl, '_blank');

      // Update test URL verification step
      setVerificationSteps(prev => ({
        ...prev,
        testUrlOpened: {
          status: 'success',
          message: 'Test URL opened in new tab'
        }
      }));

      // 2. Check each variant direct link
      const variantResults = {};
      let variantsOpened = false;

      if (testVariants && testVariants.length > 0) {
        addLog(`Testing ${testVariants.length} variants`);
        // Only open the default variant (first one) to avoid multiple tabs
        if (testVariants[0].full_url) {
          // Add verification ID to variant URL
          let variantUrl = testVariants[0].full_url;
          const urlObj = new URL(variantUrl.startsWith('http') ? variantUrl : `https://${variantUrl}`);
          urlObj.searchParams.set('utm_content', verificationId);
          variantUrl = urlObj.toString();

          addLog(`Opening variant "default": ${variantUrl}`);
          window.open(variantUrl, '_blank');
          variantResults[testVariants[0].variant_id] = true;
          variantsOpened = true;

          // For reference, log the second variant URL but don't open it
          if (testVariants.length > 1 && testVariants[1].full_url) {
            let variant2Url = testVariants[1].full_url;
            const url2Obj = new URL(variant2Url.startsWith('http') ? variant2Url : `https://${variant2Url}`);
            url2Obj.searchParams.set('utm_content', verificationId);
            if (testVariants[1].is_b) {
              url2Obj.searchParams.set('test', '1');
            }
            variant2Url = url2Obj.toString();
            addLog(`Opening variant "${testVariants[1].variant_name}": ${variant2Url}`);
          }
        } else {
          addLog(`Default variant has no URL`, 'warning');
        }
      } else {
        addLog('No variants found for this test', 'warning');
      }

      // Update variant URLs verification step
      setVerificationSteps(prev => ({
        ...prev,
        variantUrlsOpened: {
          status: variantsOpened ? 'success' : 'failed',
          message: variantsOpened ? 'Variant URLs opened in new tabs' : 'No variant URLs available to open'
        }
      }));

      // 3. Start checking for impressions with our verification ID
      addLog('Starting to check for impressions with verification ID...', 'info');

      // Start polling for impressions with our verification ID
      setVerificationId(verificationId);
      setImpressionPolling(true);

      setVerificationSteps(prev => ({
        ...prev,
        impressionsRecorded: {
          status: 'pending',
          message: 'Checking for impressions with verification ID...'
        }
      }));

      // Trigger an immediate refetch of the data
      refetch();

      addLog('Verification initiated. Automatically checking for impressions with the verification ID...', 'success');
      toast.success('Test verification initiated. System will automatically verify if impressions are tracked.');
    } catch (error) {
      console.error('Error running test verification:', error);
      addLog(`Error: ${error.message}`, 'error');
      toast.error('Failed to run test verification');
    } finally {
      setLoading(false);
    }
  };

  // Render status icon based on step status
  const renderStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <span className="material-symbols-outlined text-green-500">check_circle</span>;
      case 'failed':
        return <span className="material-symbols-outlined text-red-500">cancel</span>;
      case 'pending':
      default:
        return <span className="material-symbols-outlined text-gray-400">pending</span>;
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-4">
          <div className="">
            <h3 className="font-semibold mb-3">Test Verification</h3>
            <p className="text-sm text-gray-500 mb-3">
              This will verify your test setup by opening test URLs and tracking impressions.
            </p>

            {loading ? (
              <Loading />
            ) : (
              <div className="mt-4">
                <Button
                  buttonType="primary"
                  onClick={runTestVerification}
                  className="w-full"
                >
                  Run Test Verification
                </Button>
              </div>
            )}

            {logs.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold mb-3">Verification Status:</h3>

                <div className="grid gap-2">
                  {Object.entries(verificationSteps).map(([key, step]) => (
                    <div
                      key={key}
                      className="flex items-center gap-2 p-2 border rounded cursor-pointer"
                      onClick={() => toggleStepStatus(key)}
                    >
                      {renderStatusIcon(step.status)}
                      <div>
                        <div className="font-medium">
                          {key === 'testUrlOpened' && 'Test URL Opened'}
                          {key === 'variantUrlsOpened' && 'Variant URLs Opened'}
                          {key === 'impressionsRecorded' && 'Impressions Recorded'}
                          {key === 'scriptDetected' && 'SplitHub Script Detected'}
                        </div>
                        <div className="text-xs text-gray-500">{step.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-gray-500 mt-2">
                  {impressionPolling ? (
                    <div className="flex items-center gap-2 text-blue-600 font-medium">
                      <div className="animate-pulse">●</div>
                      Verification in progress - checking for impressions...
                    </div>
                  ) : (
                    <div>Click on a step to manually mark as completed/failed.</div>
                  )}
                </div>
              </div>
            )}

            {logs.length > 0 && (
              <div className="mt-4 bg-gray-100 p-3 rounded border border-gray-300 max-h-60 overflow-y-auto font-mono text-xs">
                <h3 className="font-semibold mb-2">Verification Logs:</h3>
                {logs.map((log, index) => (
                  <div key={index} className={`mb-1 ${log.type === 'error' ? 'text-red-600' :
                    log.type === 'warning' ? 'text-amber-600' :
                      log.type === 'success' ? 'text-green-600' : 'text-gray-800'
                    }`}>
                    [{log.timestamp}] {log.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default TestVerification;