import React, { useState } from 'react';
import axios from '/axiosConfig';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import ReactMarkdown from 'react-markdown';

const AiAnalysis = ({ testId, aiResults, totalImpressions, aggregatedData, role, onAnalysisUpdate }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { global_statistics, variant_statistics } = aggregatedData;

  const defaultGlobalStatistics = {
    impressions: 0,
    conversions: 0,
    avg_max_scroll_depth: 0,
    avg_time_on_page: 0,
  };

  const stats = global_statistics || defaultGlobalStatistics;

  const filterTop5 = (data) => {
    const filteredData = Object.entries(data)
      .filter(([key, value]) => value.count > 0)
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 5)
      .reduce((obj, [key, value]) => {
        obj[key] = value;
        return obj;
      }, {});
    return filteredData;
  };

  const preprocessData = (data) => {
    return data.map((variant) => {
      if (variant.utm_sources) variant.utm_sources = filterTop5(variant.utm_sources);
      if (variant.utm_mediums) variant.utm_mediums = filterTop5(variant.utm_mediums);
      if (variant.utm_campaigns) variant.utm_campaigns = filterTop5(variant.utm_campaigns);
      if (variant.utm_terms) variant.utm_terms = filterTop5(variant.utm_terms);
      if (variant.utm_contents) variant.utm_contents = filterTop5(variant.utm_contents);
      if (variant.devices) variant.devices = filterTop5(variant.devices);
      if (variant.browsers) variant.browsers = filterTop5(variant.browsers);
      if (variant.os) variant.os = filterTop5(variant.os);
      if (variant.languages) variant.languages = filterTop5(variant.languages);
      if (variant.cities) variant.cities = filterTop5(variant.cities);
      return variant;
    });
  };

  const handleAnalyze = async () => {
    setIsLoading(true);
    setIsAnalyzing(true);

    const cleanedVariantStatistics = preprocessData(variant_statistics);

    console.log('Sending enhanced aggregated data:', JSON.stringify(cleanedVariantStatistics, null, 2));

    try {
      const response = await axios.post(`/api/analyze-test/${testId}`, { variant_statistics: cleanedVariantStatistics });
      console.log('Analysis response:', response);
      if (onAnalysisUpdate) {
        onAnalysisUpdate(); // Call the function to update the analysis
      }
    } catch (error) {
      console.error('Error initiating analysis:', error);
    } finally {
      setIsLoading(false);
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col justify-center bg-purple-100 border-[1px] border-purple-500 rounded-lg shadow dark:bg-gray-800 dark:border-gray-700 p-5 h-full">
      {aiResults ? (
        <div>
          <div className='mb-2 aitext flex flex-col gap-3'>
            <ReactMarkdown>{JSON.parse(aiResults).analysis_result}</ReactMarkdown>
          </div>
          {role !== 'Viewer' && isAnalyzing && (
            <p className='text-purple-500'>
              We are analyzing data... report is building.
            </p>
          )}
        </div>
      ) : (
        <div className='flex flex-col gap-2 justify-start items-start'>
          {global_statistics.impressions > 2000 ? (
            <>
              <p className='mb-2'>No analysis available yet.</p>
              {role !== 'Viewer' && !isAnalyzing && (
                <Button buttonType="purple" onClick={handleAnalyze} disabled={totalImpressions < 2000 || isLoading}>
                  {totalImpressions < 2000 ? 'Collecting impressions...' : isLoading ? 'Analyzing...' : 'Analyze'}
                </Button>
              )}
              {isAnalyzing && (
                <p className='text-purple-500'>
                  We are analyzing data... report is building.
                </p>
              )}
            </>
          ) : (
            <p className='text-purple-500'>
              Waiting for more impressions to be collected... {global_statistics.impressions}/2000
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default AiAnalysis;
