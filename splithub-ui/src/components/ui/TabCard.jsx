import React, { useState, useMemo } from 'react';
import { Tab, Tabs, TabList, TabPanel } from 'react-tabs';
import 'react-tabs/style/react-tabs.css';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts';
import { useTable, useSortBy, useGlobalFilter } from 'react-table';
import Card from './Card';
import Button from './Button';

const hasValidData = (data, key) => {
  if (!data || !Array.isArray(data)) return false;

  const groupedData = data.reduce((result, currentValue) => {
    let value = currentValue[key];
    if (!value) return result;

    // Handle malformed data - if it's a string, try to parse it as JSON
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch (e) {
        // If parsing fails, skip this entry
        console.warn(`Failed to parse ${key} data for variant ${currentValue.variant_id}:`, value);
        return result;
      }
    }

    // Ensure value is an object after potential parsing
    if (!value || typeof value !== 'object') return result;

    Object.entries(value).forEach(([v, metrics]) => {
      v = v.trim();
      if (v.toLowerCase() !== 'unknown') {
        result[v] = metrics.count;
      }
    });
    return result;
  }, {});

  return Object.keys(groupedData).length > 0;
};

const TabCard = ({ title, description, allData = [], groupKey, testStatus }) => {
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedChartMetric, setSelectedChartMetric] = useState('impressions');
  const [visibleCount, setVisibleCount] = useState(10); // Initial limit of visible rows

  const handleChartMetricChange = (metric) => {
    setSelectedChartMetric(metric);
  };

  const filteredData = selectedVariantId
    ? allData.filter(data => data.variant_id === selectedVariantId)
    : allData;

  // Helper function to truncate long text with ellipsis
  const truncateText = (text, maxLength = 20) => {
    if (!text || typeof text !== 'string') return text;
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  };

  const chartData = useMemo(() => {
    const groupedByKey = filteredData.reduce((acc, variant) => {
      let variantData = variant[groupKey];

      // Handle malformed data - if it's a string, try to parse it as JSON
      if (typeof variantData === 'string') {
        try {
          variantData = JSON.parse(variantData);
        } catch (e) {
          // If parsing fails, skip this variant
          console.warn(`Failed to parse ${groupKey} data for variant ${variant.variant_id}:`, variantData);
          return acc;
        }
      }

      // Ensure variantData is an object
      if (!variantData || typeof variantData !== 'object') {
        return acc;
      }

      Object.entries(variantData).forEach(([key, value]) => {
        if (key.toLowerCase() === 'unknown' || value.count === 'unknown') {
          return; // Skip "unknown" values
        }

        // Normalize device names to handle case inconsistencies
        let normalizedKey = key;
        if (groupKey === 'devices') {
          // Normalize common device names
          const deviceMap = {
            'desktop': 'Desktop',
            'mobile': 'Mobile',
            'tablet': 'Tablet'
          };
          normalizedKey = deviceMap[key.toLowerCase()] || key;
        }

        if (!acc[normalizedKey]) {
          acc[normalizedKey] = {
            name: truncateText(normalizedKey, 15),
            fullName: normalizedKey // Store the full name for tooltip
          };
        }

        // Calculate CTR if not provided by backend
        const impressions = typeof value === 'object' ? (value.count || 0) : (value || 0);
        const conversions = typeof value === 'object' ? (value.conversions || 0) : 0;
        const calculatedCTR = impressions > 0 ? (conversions / impressions) * 100 : 0;

        // If this normalized key already exists for this variant, merge the data
        if (acc[normalizedKey][variant.variant_name]) {
          acc[normalizedKey][variant.variant_name].impressions += impressions;
          acc[normalizedKey][variant.variant_name].conversions += conversions;
          // Recalculate CTR with merged data
          const totalImpressions = acc[normalizedKey][variant.variant_name].impressions;
          const totalConversions = acc[normalizedKey][variant.variant_name].conversions;
          acc[normalizedKey][variant.variant_name].ctr = totalImpressions > 0 ? (totalConversions / totalImpressions) * 100 : 0;
        } else {
          acc[normalizedKey][variant.variant_name] = {
            impressions: impressions,
            conversions: conversions,
            ctr: value.ctr !== undefined ? value.ctr : calculatedCTR, // Use backend CTR or calculate
          };
        }
      });
      return acc;
    }, {});

    // Debug: Log the chartData structure for the first item
    const chartDataValues = Object.values(groupedByKey);

    return chartDataValues.sort((a, b) => {
      const aValue = Object.values(a).reduce((sum, val) => sum + (val.impressions || 0), 0);
      const bValue = Object.values(b).reduce((sum, val) => sum + (val.impressions || 0), 0);
      return bValue - aValue;
    });
  }, [filteredData, groupKey]);


  // Full list of data for table
  const tableData = useMemo(() => {
    const data = Object.values(chartData).map(item => {
      const row = { name: item.name };
      filteredData.forEach(variant => {
        // Check if the variant data exists for this item
        if (item[variant.variant_name]) {
          // Get the value for the selected metric
          const value = item[variant.variant_name][selectedChartMetric];
          row[variant.variant_name] = value !== undefined ? value : 0;

          // If the value is undefined and we're looking for CTR, calculate it manually
          if (selectedChartMetric === 'ctr' && value === undefined) {
            const impressions = item[variant.variant_name].impressions || 0;
            const conversions = item[variant.variant_name].conversions || 0;
            row[variant.variant_name] = impressions > 0 ? (conversions / impressions) * 100 : 0;
          }
        } else {
          row[variant.variant_name] = 0;
        }
      });
      return row;
    });

    return data;
  }, [chartData, filteredData, selectedChartMetric]);

  // Find the best variant based on CTR in the filtered data
  const bestVariantByCTR = useMemo(() => {
    if (!filteredData || filteredData.length === 0) return null;

    return filteredData.reduce((best, current) => {
      const currentCTR = current.conversions > 0 ? (current.conversions / current.impressions) * 100 : 0;
      const bestCTR = best.conversions > 0 ? (best.conversions / best.impressions) * 100 : 0;

      return currentCTR > bestCTR ? current : best;
    }, filteredData[0]);
  }, [filteredData]);

  const columns = useMemo(() => {
    return [
      {
        Header: groupKey,
        accessor: 'name',
      },
      ...filteredData.map(variant => ({
        Header: () => (
          <span>
            {variant.variant_name}
            {variant.variant_id === bestVariantByCTR?.variant_id && <span className="text-yellow-500 ml-1">★</span>}
          </span>
        ),
        accessor: variant.variant_name,
        Cell: ({ value }) => (selectedChartMetric === 'ctr' ? `${value.toFixed(2)}%` : value),
      })),
    ];
  }, [filteredData, groupKey, selectedChartMetric, bestVariantByCTR]);

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    rows,
    prepareRow,
    setGlobalFilter,
  } = useTable(
    { columns, data: tableData },
    useGlobalFilter,
    useSortBy
  );

  // Now use full list of lines for checking
  const totalRows = rows.length;

  // Trim only displayed lines
  const visibleRows = rows.slice(0, visibleCount);

  const handleShowMore = () => {
    setVisibleCount((prevCount) => prevCount + 10);
  };

  if (testStatus !== 'inactive' && !hasValidData(filteredData, groupKey)) {
    return null;
  }

  const barColors = ['#4F46E5', '#10B981', '#F97316', '#8B5CF6', '#06B6D4', '#EC4899'];

  // Check if we actually have data to display
  const hasChartData = chartData && chartData.length > 0;

  // Limit chart data to top 5 entries only
  const top5ChartData = chartData.slice(0, 5);

  return (
    <Card title={title} description={description}>
      {!hasChartData ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
          </svg>
          <p className="text-base font-medium text-gray-600 mb-1">No data available</p>
          <p className="text-sm text-gray-500">There is currently no data available for this category.</p>
        </div>
      ) : (
        <div>
          <Tabs>
            <TabList className="flex flex-wrap border-b border-gray-200 mb-6">
              <Tab
                onClick={() => handleChartMetricChange('impressions')}
                className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer"
                selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600"
              >
                Impressions
              </Tab>
              <Tab
                onClick={() => handleChartMetricChange('conversions')}
                className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer"
                selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600"
              >
                Conversions
              </Tab>
              <Tab
                onClick={() => handleChartMetricChange('ctr')}
                className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer"
                selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600"
              >
                CTR
              </Tab>
            </TabList>

            <TabPanel>
              <div className="bg-gradient-to-br from-gray-50 to-indigo-50 p-4 rounded-lg w-full">
                <div className="text-xs text-gray-500 italic mb-2">Showing top 5 entries</div>
                <div className="w-full overflow-x-auto">
                  <div style={{ minWidth: '500px', width: '100%', height: '300px' }}>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={top5ChartData} margin={{ top: 10, right: 30, left: 20, bottom: 35 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <YAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12 }}
                          tickFormatter={(value) => value.toLocaleString()}
                        />
                        <XAxis
                          dataKey="name"
                          type="category"
                          axisLine={false}
                          tickLine={false}
                          tick={({ x, y, payload }) => {
                            return (
                              <g transform={`translate(${x},${y})`}>
                                <text
                                  x={0}
                                  y={0}
                                  dy={16}
                                  textAnchor="end"
                                  fill="#666"
                                  fontSize={12}
                                  transform="rotate(-35)"
                                >
                                  {payload.value}
                                </text>
                              </g>
                            );
                          }}
                          height={40}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '8px',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                            border: '1px solid #e2e8f0'
                          }}
                          labelFormatter={(label) => {
                            // Find the full name from chartData
                            const dataPoint = chartData.find(item => item.name === label);
                            return dataPoint?.fullName || label;
                          }}
                          formatter={(value, name) => {
                            return selectedChartMetric === 'ctr'
                              ? [`${value.toFixed(2)}%`, name]
                              : [value.toLocaleString(), name];
                          }}
                        />
                        <Legend
                          layout="horizontal"
                          verticalAlign="top"
                          align="center"
                          height={30}
                          wrapperStyle={{ paddingBottom: '5px' }}
                        />
                        {filteredData.map((variant, index) => (
                          <Bar
                            key={variant.variant_name}
                            dataKey={`${variant.variant_name}.${selectedChartMetric}`}
                            name={variant.variant_id === bestVariantByCTR?.variant_id ? `${variant.variant_name} ★` : variant.variant_name}
                            fill={barColors[index % barColors.length]}
                            radius={[4, 4, 0, 0]}
                            barSize={30}
                            animationDuration={1000}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </TabPanel>

            <TabPanel>
              <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg w-full">
                <div className="text-xs text-gray-500 italic mb-2">Showing top 5 entries</div>
                <div className="w-full overflow-x-auto">
                  <div style={{ minWidth: '500px', width: '100%', height: '300px' }}>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={top5ChartData} margin={{ top: 10, right: 30, left: 20, bottom: 35 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <YAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12 }}
                          tickFormatter={(value) => value.toLocaleString()}
                        />
                        <XAxis
                          dataKey="name"
                          type="category"
                          axisLine={false}
                          tickLine={false}
                          tick={({ x, y, payload }) => {
                            return (
                              <g transform={`translate(${x},${y})`}>
                                <text
                                  x={0}
                                  y={0}
                                  dy={16}
                                  textAnchor="end"
                                  fill="#666"
                                  fontSize={12}
                                  transform="rotate(-35)"
                                >
                                  {payload.value}
                                </text>
                              </g>
                            );
                          }}
                          height={40}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '8px',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                            border: '1px solid #e2e8f0'
                          }}
                          labelFormatter={(label) => {
                            // Find the full name from chartData
                            const dataPoint = chartData.find(item => item.name === label);
                            return dataPoint?.fullName || label;
                          }}
                          formatter={(value, name) => [value.toLocaleString(), name]}
                        />
                        <Legend
                          layout="horizontal"
                          verticalAlign="top"
                          align="center"
                          height={30}
                          wrapperStyle={{ paddingBottom: '5px' }}
                        />
                        {filteredData.map((variant, index) => (
                          <Bar
                            key={variant.variant_name}
                            dataKey={`${variant.variant_name}.conversions`}
                            name={variant.variant_id === bestVariantByCTR?.variant_id ? `${variant.variant_name} ★` : variant.variant_name}
                            fill={barColors[index % barColors.length]}
                            radius={[4, 4, 0, 0]}
                            barSize={30}
                            animationDuration={1000}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </TabPanel>

            <TabPanel>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg w-full">
                <div className="text-xs text-gray-500 italic mb-2">Showing top 5 entries</div>
                <div className="w-full overflow-x-auto">
                  <div style={{ minWidth: '500px', width: '100%', height: '300px' }}>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={top5ChartData} margin={{ top: 10, right: 30, left: 20, bottom: 35 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <YAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12 }}
                          tickFormatter={(value) => `${value}%`}
                        />
                        <XAxis
                          dataKey="name"
                          type="category"
                          axisLine={false}
                          tickLine={false}
                          tick={({ x, y, payload }) => {
                            return (
                              <g transform={`translate(${x},${y})`}>
                                <text
                                  x={0}
                                  y={0}
                                  dy={16}
                                  textAnchor="end"
                                  fill="#666"
                                  fontSize={12}
                                  transform="rotate(-35)"
                                >
                                  {payload.value}
                                </text>
                              </g>
                            );
                          }}
                          height={40}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            borderRadius: '8px',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                            border: '1px solid #e2e8f0'
                          }}
                          labelFormatter={(label) => {
                            // Find the full name from chartData
                            const dataPoint = chartData.find(item => item.name === label);
                            return dataPoint?.fullName || label;
                          }}
                          formatter={(value, name) => [`${value.toFixed(2)}%`, name]}
                        />
                        <Legend
                          layout="horizontal"
                          verticalAlign="top"
                          align="center"
                          height={30}
                          wrapperStyle={{ paddingBottom: '5px' }}
                        />
                        {filteredData.map((variant, index) => (
                          <Bar
                            key={variant.variant_name}
                            dataKey={`${variant.variant_name}.ctr`}
                            name={variant.variant_id === bestVariantByCTR?.variant_id ? `${variant.variant_name} ★` : variant.variant_name}
                            fill={barColors[index % barColors.length]}
                            radius={[4, 4, 0, 0]}
                            barSize={30}
                            animationDuration={1000}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </TabPanel>
          </Tabs>

          <div className="mt-4">
            <div className="relative mb-6">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                </svg>
              </div>
              <input
                type="text"
                onChange={e => setGlobalFilter(e.target.value)}
                placeholder="Search entries..."
                className="block w-full p-2.5 pl-10 text-sm text-gray-900 border border-gray-200 rounded-lg bg-gray-50 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
              <table {...getTableProps()} className="w-full table-auto divide-y divide-gray-200">
                <thead>
                  {headerGroups.map(headerGroup => (
                    <tr {...headerGroup.getHeaderGroupProps()} className="bg-gray-50">
                      {headerGroup.headers.map(column => (
                        <th
                          {...column.getHeaderProps(column.getSortByToggleProps())}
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
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody {...getTableBodyProps()} className="bg-white divide-y divide-gray-200">
                  {visibleRows.map(row => {
                    prepareRow(row);
                    return (
                      <tr {...row.getRowProps()} className="hover:bg-gray-50 transition-colors duration-150">
                        {row.cells.map(cell => (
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

            {/* Show Show More button, if there are hidden rows */}
            {totalRows > visibleCount && (
              <div className="mt-6 text-center">
                <Button
                  className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200"
                  onClick={handleShowMore}
                >
                  Show more ({totalRows - visibleCount} remaining)
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

export default TabCard;