import React from 'react';
import Card from '../ui/Card';
import { useQuery } from '@tanstack/react-query';
import axios from '/axiosConfig';

const UsageSettings = ({ user }) => {
  // Fetch impression usage information
  const { data: impressionData, isLoading: isImpressionLoading } = useQuery({
    queryKey: ['impressionUsage', user?.id],
    queryFn: async () => {
      try {
        const response = await axios.get('/api/user/impression-usage');
        return response.data;
      } catch (error) {
        console.error('Error fetching impression usage:', error);
        return null;
      }
    },
    enabled: !!user?.id,
  });

  // Fetch billing history
  const { data: billingHistory, isLoading: isBillingLoading } = useQuery({
    queryKey: ['billingHistory', user?.id],
    queryFn: async () => {
      try {
        const response = await axios.get('/api/user/billing-history');
        return response.data || [];
      } catch (error) {
        console.error('Error fetching billing history:', error);
        return [];
      }
    },
    enabled: !!user?.id,
  });

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount / 100); // Assuming amount is in cents
  };

  return (
    <div className="space-y-6">
      {/* Usage Overview */}
      <Card>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Usage Statistics</h2>
          <p className="text-gray-600">Your impression usage across all projects</p>
        </div>

        {isImpressionLoading ? (
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-1/3"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-6 rounded-lg border border-blue-100">
              <div className="text-2xl font-bold text-blue-600">
                {formatNumber(impressionData?.spent_impressions || 0)}
              </div>
              <div className="text-sm text-blue-800">Total Impressions</div>
            </div>

            <div className="bg-green-50 p-6 rounded-lg border border-green-100">
              <div className="text-2xl font-bold text-green-600">
                {formatNumber(impressionData?.total_projects || 0)}
              </div>
              <div className="text-sm text-green-800">Total Projects</div>
            </div>

            <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-100">
              <div className="text-2xl font-bold text-yellow-600">
                {formatNumber(impressionData?.reserved_impressions || 0)}
              </div>
              <div className="text-sm text-yellow-800">Reserved</div>
            </div>

            <div className="bg-gray-50 p-6 rounded-lg border border-gray-100">
              <div className="text-2xl font-bold text-gray-600">
                {formatNumber(impressionData?.deleted_impressions || 0)}
              </div>
              <div className="text-sm text-gray-800">Deleted</div>
            </div>
          </div>
        )}
      </Card>

      {/* Billing History */}
      <Card>
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Billing History</h2>
          <p className="text-gray-600">View your past invoices and payments</p>
        </div>

        {isBillingLoading ? (
          <div className="animate-pulse space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-200 rounded"></div>
            ))}
          </div>
        ) : billingHistory && billingHistory.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 text-sm font-medium text-gray-600">Date</th>
                  <th className="text-left py-3 text-sm font-medium text-gray-600">Description</th>
                  <th className="text-left py-3 text-sm font-medium text-gray-600">Amount</th>
                  <th className="text-left py-3 text-sm font-medium text-gray-600">Status</th>
                  <th className="text-left py-3 text-sm font-medium text-gray-600">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {billingHistory.map((invoice, index) => (
                  <tr key={index}>
                    <td className="py-3 text-sm text-gray-800">
                      {formatDate(invoice.date)}
                    </td>
                    <td className="py-3 text-sm text-gray-800">
                      {invoice.description}
                    </td>
                    <td className="py-3 text-sm text-gray-800">
                      {formatCurrency(invoice.amount)}
                    </td>
                    <td className="py-3">
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${invoice.status === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                        }`}>
                        {invoice.status}
                      </span>
                    </td>
                    <td className="py-3">
                      {invoice.invoice_url ? (
                        <a
                          href={invoice.invoice_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-700 text-sm"
                        >
                          Download
                        </a>
                      ) : (
                        <span className="text-gray-400 text-sm">N/A</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <span className="material-symbols-outlined text-[48px] text-gray-300 mb-2 block">
              receipt_long
            </span>
            <p>No billing history available</p>
          </div>
        )}
      </Card>
    </div>
  );
};

export default UsageSettings;
