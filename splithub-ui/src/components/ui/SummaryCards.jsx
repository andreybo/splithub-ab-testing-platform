import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import Card from '../ui/Card';
import { useTable, useSortBy } from 'react-table';

// Progress component with animation
const Progress = ({ value, className = '' }) => (
  <div className={`w-full bg-gray-200 rounded-full h-3 overflow-hidden ${className}`}>
    <div
      className="bg-gradient-to-r from-blue-500 to-indigo-600 h-3 rounded-full transition-all duration-500 ease-out shadow-inner"
      style={{ width: `${value}%` }}
    ></div>
  </div>
);

const formatMilliseconds = (ms) => {
  if (ms === null || ms === undefined) return 'N/A';

  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));

  return [
    days > 0 ? `${days}d` : null,
    hours > 0 ? `${hours}h` : null,
    minutes > 0 ? `${minutes}m` : null,
    seconds > 0 ? `${seconds}s` : null,
  ]
    .filter(Boolean)
    .join(' ') || '0s';
};

const SummaryCards = ({ globalStatistics, variantStatistics, bestVariant, relevanceValue, maxImpressions, impressionLimit, isProgress = true }) => {
  const defaultGlobalStatistics = {
    impressions: 0,
    conversions: 0,
    linked_conversions: 0,
    avg_max_scroll_depth: 0,
    avg_time_on_page: 0,
    avg_time_since_impression: 0,
  };

  const defaultBestVariant = {
    variant_name: 'N/A',
    impressions: 0,
    conversions: 0,
    linked_conversions: 0,
    conversionRate: 0,
    avg_max_scroll_depth: 0,
    avg_time_on_page: 0,
    avg_time_since_impression: 0,
  };

  const stats = globalStatistics || defaultGlobalStatistics;
  const bestVar = bestVariant || defaultBestVariant;

  // Calculate progress percentage, ensure it doesn't exceed 100%
  const progressPercentage = Math.min(100, ((stats.impressions || 0) / (impressionLimit || 1)) * 100);

  // Process variant statistics
  const processedVariantStatistics = useMemo(() => {
    if (!variantStatistics) return [];

    return variantStatistics.map(variant => {
      // Use conversions (all conversions have unique_id now)
      const conversionCount = variant.conversions || 0;

      // Calculate CTR based on conversions
      const ctr = variant.impressions > 0
        ? parseFloat((conversionCount / variant.impressions * 100).toFixed(2))
        : 0;

      return {
        ...variant,
        displayed_conversions: conversionCount,
        displayed_ctr: ctr
      };
    });
  }, [variantStatistics]);

  const variantChartData = processedVariantStatistics.map((variant) => ({
    name: variant.variant_name,
    impressions: variant.impressions,
    conversions: variant.displayed_conversions,
    ctr: variant.displayed_ctr,
  }));

  const columns = useMemo(
    () => [
      {
        Header: 'Variant Name',
        accessor: 'variant_name',
        Cell: ({ value, row }) => {
          // Add star emoji (★) for the best performing variant by CTR
          const isBestVariant = row.original.variant_name === bestVariant.variant_name;
          return (
            <span>
              {value} {isBestVariant && <span className="text-yellow-500">★</span>}
            </span>
          );
        }
      },
      {
        Header: 'Impressions',
        accessor: 'impressions',
      },
      {
        Header: 'Conversions',
        accessor: 'displayed_conversions',
      },
      {
        Header: 'CTR',
        accessor: 'displayed_ctr',
        Cell: ({ value }) => `${(value).toFixed(2)}%`,
      },
      {
        Header: 'Time to Convert',
        accessor: 'avg_time_since_impression',
        Cell: ({ value }) => {
          if (!value) return 'N/A';

          // Convert seconds to a readable format
          const seconds = Math.floor(value % 60);
          const minutes = Math.floor((value / 60) % 60);
          const hours = Math.floor((value / 3600) % 24);
          const days = Math.floor(value / 86400);

          if (days > 0) return `${days}d ${hours}h`;
          if (hours > 0) return `${hours}h ${minutes}m`;
          if (minutes > 0) return `${minutes}m ${seconds}s`;
          return `${seconds}s`;
        },
      },
      {
        Header: 'Avg Time on Page',
        accessor: 'avg_time_on_page',
        Cell: ({ value }) => formatMilliseconds(value),
      },
      {
        Header: 'Avg Scroll Depth',
        accessor: 'avg_max_scroll_depth',
        Cell: ({ value }) => `${value ? value.toFixed(0) : '0'}px`,
      },
    ],
    [bestVariant.variant_name]
  );

  const data = useMemo(() => {
    if (!processedVariantStatistics) return [];
    return processedVariantStatistics.map((variant) => ({
      ...variant,
      improvement:
        variant.displayed_ctr && bestVariant.displayed_ctr
          ? (((variant.displayed_ctr - bestVariant.displayed_ctr) / bestVariant.displayed_ctr) * 100).toFixed(2)
          : '0.00',
    }));
  }, [processedVariantStatistics, bestVariant]);

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } = useTable({ columns, data }, useSortBy);

  return (
    <div className="space-y-4">

      <Card title="Test Results">
        <div className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-indigo-600">
                {stats?.impressions?.toLocaleString() || '0'}
              </div>
              <div className="text-sm text-gray-500 mt-1">Total Impressions</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">
                {stats?.conversions?.toLocaleString() || '0'}
              </div>
              <div className="text-sm text-gray-500 mt-1">Total Conversions</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">
                {variantStatistics?.length || '0'}
              </div>
              <div className="text-sm text-gray-500 mt-1">Total Variants</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600">
                {stats?.impressions && stats?.conversions
                  ? ((stats.conversions / stats.impressions) * 100).toFixed(2)
                  : '0.00'}%
              </div>
              <div className="text-sm text-gray-500 mt-1">Overall CTR</div>
            </div>
          </div>
        </div>
        {isProgress && progressPercentage !== 100 && (
          <div className='mb-4'>
            { }
            <Progress value={progressPercentage} className="w-full" />
            <div className="mt-3 flex justify-between items-center">
              <div className="text-sm font-medium text-gray-800">
                {stats.impressions.toLocaleString()} / {impressionLimit.toLocaleString()} impressions
              </div>
              <div className="text-sm font-medium text-indigo-600">
                {progressPercentage.toFixed(1)}% complete
              </div>
            </div>
          </div>
        )}
        {variantStatistics?.length > 0 && (
          <>
            <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
              <table {...getTableProps()} className="w-full table-auto divide-y divide-gray-200">
                <thead>
                  {headerGroups.map((headerGroup) => {
                    const headerGroupProps = headerGroup.getHeaderGroupProps();
                    const headerGroupKey = headerGroupProps.key;
                    delete headerGroupProps.key;

                    return (
                      <tr key={headerGroupKey} {...headerGroupProps} className="bg-gray-50">
                        {headerGroup.headers.map((column) => {
                          const headerProps = column.getHeaderProps(column.getSortByToggleProps());
                          const key = headerProps.key; // Extract the key
                          delete headerProps.key; // Remove the key from the props to avoid spreading

                          return (
                            <th
                              key={key} // Pass the key directly
                              {...headerProps}
                              className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors duration-200"
                            >
                              <div className="flex items-center space-x-1">
                                <span>{column.render('Header')}</span>
                                <span>
                                  {column.isSorted
                                    ? column.isSortedDesc
                                      ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                      : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                                    : ''}
                                </span>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    );
                  })}
                </thead>
                <tbody {...getTableBodyProps()} className="bg-white divide-y divide-gray-200">
                  {rows.map((row) => {
                    prepareRow(row);
                    const rowProps = row.getRowProps();
                    const key = rowProps.key; // Extract the key
                    delete rowProps.key; // Remove the key from the spread props

                    const isBestVariant = row.original.variant_name === bestVariant.variant_name;

                    return (
                      <tr
                        key={key} // Pass the key directly
                        {...rowProps} // Spread the remaining props
                        className={`hover:bg-gray-50 transition-colors duration-150 ${isBestVariant
                          ? 'bg-green-50 hover:bg-green-100'
                          : ''
                          }`}
                      >
                        {row.cells.map((cell) => (
                          <td {...cell.getCellProps()} className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                            {cell.render('Cell')}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default SummaryCards;