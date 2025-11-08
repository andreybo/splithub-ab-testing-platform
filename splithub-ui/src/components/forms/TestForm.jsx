import React, { useState, useRef } from 'react';
import Button from '../ui/Button';
import Input from '../ui/Input';
import toast from "react-hot-toast";
import Card from '../ui/Card';
import Loader from '../ui/Loading';
import TargetingRulesManager from '../targeting/TargetingRulesManager';
import { useTargetingRules } from '../../hooks/useTargetingRules';

const TestForm = ({
  testDetails,
  testStatus,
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
  handleFormSubmit,
  handleAddOption,
  handleRemoveOption,
  handleChangeOptionName,
  handleEditInBuilder,
  handlePauseTest,
  role,
  loadingSave,
  loadingStart,
  isRefreshingCache,
  frozenPagePath,
  handleFreezeToggle,
  targetingRulesRef,
}) => {
  const currentDate = new Date().toISOString().split('T')[0];
  const [generatedConfig, setGeneratedConfig] = useState('');
  const { rules: targetingRules } = useTargetingRules(testDetails?.test_id);

  // Function to generate sh_id for a variant
  const generateShIdForVariant = (variant) => {
    if (!website || !testDetails) return '';
    const id = variant.variant_id || variant.tempId;
    const payload = {
      website_id: website.website_id,
      test_id: testDetails.test_id,
      variant_id: id,
    };
    try {
      return btoa(JSON.stringify(payload));
    } catch (error) {
      console.error("Error generating sh_id for variant", error);
      return '';
    }
  };

  const handleStartDateChange = (value) => {
    const selectedDate = new Date(value);
    const checkEndDate = new Date(endDate);
    if (selectedDate < new Date(currentDate)) {
      toast.error('Start date cannot be in the past');
    } else if (selectedDate > checkEndDate) {
      toast.error('Start date cannot be after end date');
    } else {
      setStartDate(value);
    }
  };

  const handleEndDateChange = (value) => {
    const selectedDate = new Date(value);
    const checkStartDate = new Date(startDate);
    if (selectedDate < new Date(currentDate)) {
      toast.error('End date cannot be in the past');
    } else if (selectedDate < checkStartDate) {
      toast.error('End date cannot be before start date');
    } else {
      setEndDate(value);
    }
  };

  // Find best variant by CTR
  const getBestVariantId = () => {
    if (!testVariants || testVariants.length <= 1) return null;

    return testVariants.reduce((best, current) => {
      if (!current.impressions || current.impressions === 0) return best;
      const currentCTR = current.conversions > 0 ? (current.conversions / current.impressions) * 100 : 0;
      const bestCTR = best ? (best.conversions > 0 ? (best.conversions / best.impressions) * 100 : 0) : 0;

      return currentCTR > bestCTR ? current : best;
    }, null)?.variant_id;
  };

  const bestVariantId = getBestVariantId();

  const handleChangeVariantName = (id, name) => {
    setTestVariants((prevVariants) =>
      prevVariants.map((variant) =>
        variant.variant_id === id || variant.tempId === id
          ? { ...variant, variant_name: name }
          : variant
      )
    );
  };

  const handleChangeOptionUrl = (id, url) => {
    // Remove splithub=test parameter if it exists
    let cleanUrl = url;
    try {
      const urlObj = new URL(url);
      if (urlObj.searchParams.has('splithub') && urlObj.searchParams.get('splithub') === 'test') {
        urlObj.searchParams.delete('splithub');
        cleanUrl = urlObj.toString();
      }
    } catch (error) {
      // Not a valid URL, use as is
    }

    setTestVariants((prevVariants) =>
      prevVariants.map((variant) =>
        variant.variant_id === id || variant.tempId === id
          ? { ...variant, full_url: cleanUrl }
          : variant
      )
    );
  };

  // Limit variants to 4 additional options (5 including default)
  const handleAddOptionWithLimit = () => {
    if (testVariants.length >= 5) {
      toast.error('You cannot add more than 4 variants.');
      return;
    }
    handleAddOption();
  };

  const handleFreezeCheckboxChange = (option) => {
    const newFrozenPath = frozenPagePath === option.full_url ? null : option.full_url;
    handleFreezeToggle(newFrozenPath);
  };

  // Sort variants by creation date with fallback - ensure we have valid variants
  const sortedTestVariants = (testVariants && Array.isArray(testVariants) && testVariants.length > 0
    ? [...testVariants]
    : []
  ).sort((a, b) => {
    // Fallback for missing or invalid dates
    const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
    const dateB = b.created_at ? new Date(b.created_at) : new Date(0);

    // Check for invalid dates
    const validDateA = !isNaN(dateA.getTime()) ? dateA : new Date(0);
    const validDateB = !isNaN(dateB.getTime()) ? dateB : new Date(0);

    return validDateA - validDateB;
  });

  // Debug: Log variant count for troubleshooting
  if (process.env.NODE_ENV === 'development') {
    console.log('TestForm variants debug:', {
      originalCount: testVariants?.length || 0,
      sortedCount: sortedTestVariants.length,
      testStatus,
      hasVariants: !!testVariants,
      isArray: Array.isArray(testVariants),
      variants: testVariants
    });
  }

  const generateConfigScript = () => {
    const getPathWithoutDomain = (url) => {
      try {
        const urlObj = new URL(url);
        return urlObj.pathname + urlObj.search + urlObj.hash;
      } catch (e) {
        return url;
      }
    };

    const getPathWithShId = (variant) => {
      const sh_id = generateShIdForVariant(variant);
      const fullUrl = variant.full_url || '';
      const pathWithoutDomain = getPathWithoutDomain(fullUrl);
      return pathWithoutDomain.includes('?')
        ? `${pathWithoutDomain}&sh_id=${sh_id}`
        : `${pathWithoutDomain}?sh_id=${sh_id}`;
    };

    const config = {
      id: testDetails.test_id,
      type: "redirect",
      path: getPathWithoutDomain((testVariants.find(variant => variant.variant_name === "default") || {}).full_url),
      status: testStatus,
      storage: "localStorage",
      cookieExpiration: 7,
      sendEvent: false,
      gaEventName: "",
      variants: testVariants
        .filter(variant => variant.variant_name !== "default")
        .map((variant) => ({
          name: variant.variant_name,
          value: getPathWithShId(variant),
        })),
    };

    const configScript = `<script>
    window.abTestConfig = ${JSON.stringify([config], null, 2)};
  </script>`;
    const jsScript = `<script src="http://splithub.io/scripts/ab.min.js"></script>`;
    return configScript + "\n" + jsScript;
  };

  // Handler for generating config script and opening dropdown
  const handleGenerateConfig = () => {
    const config = generateConfigScript();
    setGeneratedConfig(config);
    toast.success('Configuration script generated');
  };

  // Copy generated config to clipboard
  const handleCopyConfig = () => {
    navigator.clipboard.writeText(generatedConfig)
      .then(() => toast.success("Config copied to clipboard!"))
      .catch((err) => toast.error("Failed to copy config: " + err));
  };

  return (
    <div className={`flex flex-col gap-4 ${testStatus}`}>
      {loadingSave ? (
        <Loader />
      ) : (
        <form onSubmit={handleFormSubmit}>
          {/* Test URL Information */}
          <Card cardClass="mb-4">
            <h3 className='text-lg font-semibold mb-2'>Test URL</h3>
            <div className='flex flex-col gap-2'>
              {website?.domain && testDetails?.page_path && (
                <div className='flex flex-col gap-1'>
                  <div className='p-2 bg-blue-50 rounded border text-blue-800 text-sm break-all'>
                    https://{website.domain}{testDetails.page_path}
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card cardClass="mb-4">
            <h3 className='text-lg font-semibold mb-2'>Test Variants:</h3>

            {/* Show loading state if no variants are available but we expect them */}
            {testDetails && !sortedTestVariants.length && (testStatus === 'in progress' || testStatus === 'active') && (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                  <span className="text-blue-700 text-sm">
                    Syncing variant data from Analytics Engine...
                  </span>
                </div>
              </div>
            )}

            <div className='flex flex-col gap-4 items-start w-full mb-4'>
              {sortedTestVariants && sortedTestVariants.length > 0 ? sortedTestVariants.map((option, index) => {
                const variantId = option.variant_id || option.tempId;
                const sh_id = generateShIdForVariant(option);
                // Build full URL with sh_id parameter
                const fullLink = option.full_url
                  ? (option.full_url.includes('?')
                    ? `${option.full_url}&sh_id=${sh_id}`
                    : `${option.full_url}?sh_id=${sh_id}`)
                  : '';
                // Generate a unique key to avoid React rendering issues
                const uniqueKey = variantId || `temp-${index}-${option.variant_name}`;
                return (
                  <div key={uniqueKey} className='w-full'>
                    <div className='w-full grid grid-cols-[20px_0.3fr_0.7fr_52px] gap-2 items-start'>
                      <div className='flex justify-center items-center'>
                        <span className='text-sm'>{index + 1}</span>
                      </div>
                      <div className="relative w-full">
                        <Input
                          label="Variant Name"
                          name="variantName"
                          type="text"
                          required
                          disabled={testStatus === "active" || testStatus === "in progress" || option.variant_name === "default" || role === 'viewer' || loadingSave || isRefreshingCache}
                          value={option.variant_name || ''}
                          onChange={(e) => handleChangeVariantName(variantId, e.target.value)}
                        />
                        {variantId === bestVariantId && option.impressions > 0 && (
                          <span className="absolute right-2 top-[50%] text-yellow-400 font-bold text-lg">★</span>
                        )}
                      </div>
                      <Input
                        label="URL"
                        type="text"
                        name="url"
                        required
                        disabled={testStatus === "active" || testStatus === "in progress" || option.variant_name === "default" || role === 'viewer' || loadingSave || isRefreshingCache}
                        value={option.full_url}
                        onChange={(e) => handleChangeOptionUrl(variantId, e.target.value)}
                      />
                      {role !== "viewer" && testStatus !== 'active' && option.variant_name !== "default" && !loadingSave && !isRefreshingCache && testStatus !== "in progress" && (
                        <Button
                          className="justify-center items-center border border-red-500 flex group hover:bg-red-500"
                          buttonType="withIcon"
                          onClick={() => handleRemoveOption(variantId)}
                        >
                          <span className="material-symbols-outlined text-[18px] text-red-500 group-hover:text-white">delete</span>
                        </Button>
                      )}
                      {role !== "viewer" && testStatus === 'active' && option.variant_name !== "default" && !loadingSave && !isRefreshingCache && (
                        <div className='flex flex-col justify-center items-center'>
                          <input
                            type="checkbox"
                            checked={frozenPagePath === option.full_url}
                            onChange={() => handleFreezeCheckboxChange(option)}
                            disabled={testStatus === "in progress" || loadingSave || isRefreshingCache}
                          />
                          <span className='text-[12px] text-gray-500'>Freeze</span>
                        </div>
                      )}
                    </div>
                    <div className="w-full grid grid-cols-[20px_1fr_52px] gap-2 items-start mt-2 border-b border-gray-200 pb-2">
                      <div></div>
                      <div className='grid grid-cols-[1fr_50px] w-full'>
                        <small className="text-gray-500 break-all truncate">Direct link: {fullLink}</small>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(fullLink);
                            toast.success("Test URL copied to clipboard");
                          }}
                          className="text-xs text-blue-500 underline self-start text-right"
                        >
                          Copy
                        </button>
                      </div>
                      <div></div>
                    </div>
                  </div>
                );
              }) : (
                <div className="text-center py-8">
                  <div className="text-gray-500 mb-2">
                    {(testStatus === 'in progress' || testStatus === 'active')
                      ? 'Variant data is being synchronized...'
                      : 'No variants available'
                    }
                  </div>
                  {testDetails?.full_url && (
                    <div className="text-sm text-gray-400 mt-2">
                      <span>Default test URL: </span>
                      <span className="font-mono break-all">{testDetails.full_url}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div>
              {role !== "viewer" && testStatus !== "active" && testStatus !== "in progress" && !loadingSave && !isRefreshingCache && (
                <Button onClick={handleAddOptionWithLimit} className="text-sm bg-gray-900 hover:bg-blue-500 text-white py-1 px-2 rounded">
                  Add Variant
                </Button>
              )}
            </div>
          </Card>
          <Card>
            <div className='mb-4 flex flex-col gap-1'>
              <Input
                label="Start Date"
                type="date"
                name="startDate"
                disabled={testStatus === "active" || testStatus === "in progress" || role === 'viewer' || loadingSave || isRefreshingCache}
                value={startDate}
                min={currentDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
              />
            </div>
            <div className='mb-4 flex flex-col gap-1'>
              <Input
                label="End Date"
                type="date"
                name="endDate"
                disabled={testStatus === "active" || testStatus === "in progress" || role === 'viewer' || loadingSave || isRefreshingCache}
                value={endDate}
                min={currentDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
              />
            </div>
            <div className='mb-4 flex flex-col gap-1'>
              <Input
                label="Traffic Percentage"
                disabled={testStatus === "active" || testStatus === "in progress" || role === 'viewer' || loadingSave || isRefreshingCache}
                type="number"
                min="0"
                max="100"
                name="trafficPercentage"
                value={trafficPercentage}
                onChange={(e) => setTrafficPercentage(e.target.value)}
              />
            </div>
            <div className="mb-6 flex flex-col gap-1">
              <Input
                label="Impression Limit"
                id="impressionLimit"
                type="number"
                name="impressionLimit"
                value={impressionLimit}
                onChange={(e) => setImpressionLimit(e.target.value)}
                max={maxImpressions || 0}
                disabled={testStatus === "active" || testStatus === "in progress" || role === 'viewer' || loadingSave || isRefreshingCache}
              />
              <div className='flex flex-row gap-1 items-center'>
                <span className='material-symbols-outlined text-[18px] text-gray-500'>info</span>
                <small className="text-gray-500">
                  Available impressions: <b>{Math.max(0, maxImpressions || 0)}</b>
                </small>
              </div>
            </div>
            {/* Removed action buttons - they are now in the header */}
          </Card>
        </form>
      )}

      {/* Advanced Targeting Rules - Only show when test exists and role is not viewer */}
      {testDetails?.test_id && role !== 'viewer' && (
        <div className="mt-4">
          <TargetingRulesManager
            ref={targetingRulesRef}
            testId={testDetails.test_id}
            initialRules={targetingRules}
            disabled={testStatus === "active" || testStatus === "in progress" || loadingSave || isRefreshingCache}
            showPreview={true}
            showSaveButton={false}
            onChange={(newRules) => {
              // Handle rule changes if needed
              console.log('Targeting rules changed:', newRules);
            }}
          />
        </div>
      )}

      {/* Dropdown for Generated Config Script */}
      <div className="mt-0 mb-8">
        <details open={!!generatedConfig} className="bg-gray-50 border border-gray-200 rounded p-4">
          <summary className="cursor-pointer font-semibold">Config</summary>
          <div className="text-xs text-gray-600 mt-2 mb-4">
            <p>
              You can use this configuration with our JavaScript or npm library to control redirects on your side.
            </p>
            <p>
              Learn more at our{' '}
              <a
                href="https://splithub.io/builder"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 underline"
              >
                Config Builder
              </a>
              , view our{' '}
              <a
                href="https://github.com/splithub-io/ab-easy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 underline"
              >
                GitHub repository
              </a>
              , or check out our{' '}
              <a
                href="https://www.npmjs.com/package/splithub-ab-testing"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 underline"
              >
                npm package
              </a>.
            </p>
            <p className="mt-2 bg-red-100 p-2 rounded text-red-800">
              <b>Note:</b><br />
              An integration script is still required for registration impressions..
            </p>
          </div>
          {generatedConfig ? (
            <>
              <pre className="text-sm font-mono p-2 bg-gray-100 rounded border block w-full whitespace-pre-wrap break-all">
                {generatedConfig}
              </pre>
              <div className="flex gap-2 mt-2">
                <Button onClick={handleGenerateConfig} className="bg-purple-500 hover:bg-purple-600 text-white py-1 px-3 rounded text-sm">
                  Regenerate Config
                </Button>
                <Button onClick={handleCopyConfig} className="bg-blue-500 hover:bg-blue-600 text-white py-1 px-3 rounded text-sm">
                  Copy Config
                </Button>
              </div>
            </>
          ) : (
            <Button onClick={handleGenerateConfig} className="bg-purple-500 hover:bg-purple-600 text-white py-2 px-4 rounded">
              Generate Config
            </Button>
          )}
        </details>
      </div>
    </div>
  );
};

export default TestForm;
