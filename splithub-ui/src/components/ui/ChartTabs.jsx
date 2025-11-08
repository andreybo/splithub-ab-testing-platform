import React, { useState, useMemo } from 'react';
import { Tab, Tabs, TabList, TabPanel } from 'react-tabs';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Card from './Card';

const prepareSeries = (data_timeline, sortedVariantData, key) => {
  if (!data_timeline || !sortedVariantData) return [];

  const series = {};
  data_timeline.forEach(item => {
    const { variant_id, variant_name } = sortedVariantData.find(variant => variant.variant_id === item.variant_id) || {};
    if (!series[variant_name]) {
      series[variant_name] = [];
    }
    const value = key === 'ctr' ? (item[key] * 100).toFixed(2) : item[key];
    series[variant_name].push({
      date: new Date(item.day).getTime(),
      [variant_name]: parseFloat(value),
    });
  });
  return Object.entries(series).map(([name, data]) => ({
    name,
    data,
  }));
};

const ChartTabs = ({ sortedVariantData = [], data_timeline = [], xaxis = {} }) => {
  const [selectedTab, setSelectedTab] = useState(0);

  const impressionsSeries = useMemo(() => prepareSeries(data_timeline, sortedVariantData, 'impressions'), [data_timeline, sortedVariantData]);
  const conversionsSeries = useMemo(() => prepareSeries(data_timeline, sortedVariantData, 'conversions'), [data_timeline, sortedVariantData]);
  const conversionRateSeries = useMemo(() => prepareSeries(data_timeline, sortedVariantData, 'ctr'), [data_timeline, sortedVariantData]);

  const handleTabSelect = (index) => {
    setSelectedTab(index);
    console.log('Selected tab index:', index);
  };

  // Remove duplicates from sortedVariantData
  const uniqueVariantData = useMemo(() => 
    sortedVariantData.filter((variant, index, self) =>
      index === self.findIndex((v) => (
        v.variant_id === variant.variant_id
      ))
    ), [sortedVariantData]
  );

  const bestVariant = useMemo(() => 
    sortedVariantData.reduce((best, variant) => {
      return variant.conversions > best.conversions ? variant : best;
    }, { variant_id: '', variant_name: '', conversions: 0 })
  , [sortedVariantData]);

  const avgCTR = useMemo(() => 
    data_timeline.length > 0 ? (data_timeline.reduce((sum, item) => sum + (item.ctr * 100), 0) / data_timeline.length).toFixed(2) : 0
  , [data_timeline]);

  const renderChart = (series, yAxisLabel) => (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis 
          dataKey="date" 
          type="number" 
          scale="time" 
          domain={['dataMin', 'dataMax']} 
          tickFormatter={(unixTime) => new Date(unixTime).toLocaleDateString()}
        />
        <YAxis label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }} />
        <Tooltip 
          labelFormatter={(label) => new Date(label).toLocaleDateString()}
          formatter={(value, name) => [value, name]}
        />
        <Legend />
        {series.map((s, index) => (
          <Line 
            key={s.name}
            type="monotone" 
            dataKey={s.name} 
            data={s.data}
            name={`${s.name} ${yAxisLabel}`}
            stroke={`hsl(${index * 360 / series.length}, 70%, 50%)`}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );

  return (
    <Card title="Daily Report" description="Trend analysis over time">
      <Tabs selectedIndex={selectedTab} onSelect={handleTabSelect}>
        <TabList className="flex flex-wrap border-b border-gray-200 mb-4">
          <Tab key="tab-impressions" className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer" selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600">Impressions</Tab>
          <Tab key="tab-conversions" className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer" selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600">Conversions</Tab>
          <Tab key="tab-ctr" className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer" selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600">CTR</Tab>
          <span className='text-gray-300 self-center mx-2'>|</span>
          {uniqueVariantData.map((variant, index) => {
            const tabKey = `tab-${variant.variant_id}-${index}`;
            return (
              <Tab key={tabKey} className="px-4 py-2 text-sm font-medium text-gray-700 border-b-2 border-transparent hover:text-indigo-600 hover:border-indigo-300 focus:outline-none transition-colors duration-150 mr-2 cursor-pointer" selectedClassName="text-indigo-600 border-indigo-600 hover:text-indigo-700 hover:border-indigo-600">{variant.variant_name}</Tab>
            );
          })}
        </TabList>

        <TabPanel key="panel-impressions">
          {impressionsSeries.length > 0 ? (
            renderChart(impressionsSeries, 'Impressions')
          ) : (
            <div className='w-full flex justify-center items-center mt-32 flex-col gap-4'>
              <span className="material-symbols-outlined text-6xl text-gray-400 group-hover:text-white">
                conversion_path
              </span>
              <span className='text-l'>No data available for Impressions</span>
            </div>
          )}
        </TabPanel>
        <TabPanel key="panel-conversions">
          {conversionsSeries.length > 0 ? (
            renderChart(conversionsSeries, 'Conversions')
          ) : (
            <div className='w-full flex justify-center items-center mt-32 flex-col gap-4'>
              <span className="material-symbols-outlined text-6xl text-gray-400 group-hover:text-white">
                conversion_path
              </span>
              <span className='text-l'>No data available for Conversions</span>
            </div>
          )}
        </TabPanel>
        <TabPanel key="panel-ctr">
          {conversionRateSeries.length > 0 ? (
            renderChart(conversionRateSeries, 'CTR (%)')
          ) : (
            <div className='w-full flex justify-center items-center mt-32 flex-col gap-4'>
              <span className="material-symbols-outlined text-6xl text-gray-400 group-hover:text-white">
                conversion_path
              </span>
              <span className='text-l'>No data available for CTR</span>
            </div>
          )}
        </TabPanel>
        {uniqueVariantData.map((variant, index) => {
          const panelKey = `panelchart-${variant.variant_id}-${index}`;
          return (
            <TabPanel key={panelKey}>
              {impressionsSeries.length > 0 || conversionsSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      type="number" 
                      scale="time" 
                      domain={['dataMin', 'dataMax']} 
                      tickFormatter={(unixTime) => new Date(unixTime).toLocaleDateString()}
                    />
                    <YAxis yAxisId="left" label={{ value: 'Impressions', angle: -90, position: 'insideLeft' }} />
                    <YAxis yAxisId="right" orientation="right" label={{ value: 'Conversions', angle: 90, position: 'insideRight' }} />
                    <Tooltip 
                      labelFormatter={(label) => new Date(label).toLocaleDateString()}
                      formatter={(value, name) => [value, name]}
                    />
                    <Legend />
                    <Line 
                      yAxisId="left"
                      type="monotone" 
                      dataKey={variant.variant_name} 
                      data={impressionsSeries.find(s => s.name === variant.variant_name)?.data || []}
                      name={`${variant.variant_name} Impressions`}
                      stroke="hsl(200, 70%, 50%)" 
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line 
                      yAxisId="right"
                      type="monotone" 
                      dataKey={variant.variant_name} 
                      data={conversionsSeries.find(s => s.name === variant.variant_name)?.data || []}
                      name={`${variant.variant_name} Conversions`}
                      stroke="hsl(120, 70%, 50%)" 
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className='w-full flex justify-center items-center mt-32 flex-col gap-4'>
                  <span className="material-symbols-outlined text-6xl text-gray-400 group-hover:text-white">
                    conversion_path
                  </span>
                  <span className='text-l'>No data available for {variant.variant_name}</span>
                </div>
              )}
            </TabPanel>
          );
        })}
      </Tabs>
    </Card>
  );
};

export default ChartTabs;