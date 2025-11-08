import React from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import { useQuery } from '@tanstack/react-query';
import axios from '/axiosConfig';

const ImpressionUsage = ({ user }) => {
  // Fetch user's impression usage data
  const { data: impressionData, isLoading, refetch } = useQuery({
    queryKey: ['impressionUsage', user?.id],
    queryFn: async () => {
      try {
        const response = await axios.get('/api/user/impression-usage');
        return response.data;
      } catch (error) {
        console.error('Error fetching impression usage:', error);
        // Return mock data based on schema structure
        return {
          max_impressions: user?.max_impressions || 10000,
          spent_impressions: user?.spent_impressions || 0,
          reserved_impressions: user?.reserved_impressions || 0,
          deleted_impressions: user?.deleted_impressions || 0,
        };
      }
    },
    enabled: !!user?.id,
  });

  const calculateUsagePercentage = () => {
    if (!impressionData?.max_impressions) return 0;
    const used = impressionData.spent_impressions || 0;
    const total = impressionData.max_impressions;
    return Math.min((used / total) * 100, 100);
  };

  const getUsageColor = (percentage) => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="h-4 bg-gray-200 rounded w-2/3 mb-6"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </Card>
      </div>
    );
  }

  const usagePercentage = calculateUsagePercentage();
  const remainingImpressions = (impressionData?.max_impressions || 0) - (impressionData?.spent_impressions || 0);

  return (
    <div className="space-y-6">
      {/* Impression Usage Overview */}
      <Card>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Impression Usage</h2>
          <p className="text-gray-600">Track your A/B test impression usage and limits</p>
        </div>

        {/* Usage Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">
              {formatNumber(impressionData?.spent_impressions)} / {formatNumber(impressionData?.max_impressions)} impressions used
            </span>
            <span className="text-sm font-medium text-gray-700">
              {usagePercentage.toFixed(1)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className={`h-3 rounded-full transition-all duration-300 ${getUsageColor(usagePercentage)}`}
              style={{ width: `${usagePercentage}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            {remainingImpressions > 0
              ? `${formatNumber(remainingImpressions)} impressions remaining`
              : 'You have reached your impression limit'
            }
          </p>
        </div>

        {/* Usage Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">
              {formatNumber(impressionData?.max_impressions)}
            </div>
            <div className="text-sm text-blue-800">Total Limit</div>
          </div>

          <div className="bg-green-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {formatNumber(impressionData?.spent_impressions)}
            </div>
            <div className="text-sm text-green-800">Used</div>
          </div>

          <div className="bg-yellow-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-yellow-600">
              {formatNumber(impressionData?.reserved_impressions)}
            </div>
            <div className="text-sm text-yellow-800">Reserved</div>
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-gray-600">
              {formatNumber(impressionData?.deleted_impressions)}
            </div>
            <div className="text-sm text-gray-800">Deleted</div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default ImpressionUsage;
