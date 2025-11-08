import React, { useMemo, useState, useEffect } from 'react';
import { MapContainer, CircleMarker, Popup, TileLayer, ZoomControl } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import 'leaflet/dist/leaflet.css';
import Loading from '../components/ui/Loading';
import TabCard from '../components/ui/TabCard';
import ChartTabs from '../components/ui/ChartTabs';
import SummaryCards from '../components/ui/SummaryCards';
import Card from '../components/ui/Card';
import QuickNavigation from '../components/ui/QuickNavigation';
import { getCountryName, getCountryCoordinates } from '../utils/countryUtils';

const TestResults = ({ testId, isLoadingAllVariants, aggregatedDataResponse, maxImpressions, impressionLimit, testStatus }) => {
  const { global_statistics, variant_statistics, data_timeline } = aggregatedDataResponse || {};
  const [sectionVisibility, setSectionVisibility] = useState({});
  const [orderedSections, setOrderedSections] = useState([]);

  // Update visibility and order state when localStorage changes
  useEffect(() => {
    const updateState = () => {
      try {
        const savedState = localStorage.getItem('quickNavigation');
        if (savedState) {
          const { itemOrder, visibility } = JSON.parse(savedState);
          setSectionVisibility(visibility || {});
          setOrderedSections(itemOrder || []);
        }
      } catch (error) {
        console.error('Error reading navigation state:', error);
      }
    };

    // Initial load
    updateState();

    // Listen for changes
    window.addEventListener('storage', updateState);
    window.addEventListener('quickNavigationUpdate', updateState);

    return () => {
      window.removeEventListener('storage', updateState);
      window.removeEventListener('quickNavigationUpdate', updateState);
    };
  }, []);

  const xaxis = useMemo(() => ({
    type: 'datetime',
    labels: {
      format: 'dd MMM',
    },
  }), []);

  const bestVariant = useMemo(() => {
    if (!variant_statistics) return { variant_id: '', variant_name: '', impressions: 0, conversions: 0, conversionRate: 0 };

    return variant_statistics.reduce((best, variant) => {
      const conversionRate = variant.impressions > 0 ? (variant.conversions / variant.impressions) * 100 : 0;
      if (conversionRate > best.conversionRate) {
        return {
          ...variant,
          conversionRate: conversionRate.toFixed(2),
          displayName: `${variant.variant_name} ★`
        };
      }
      return best;
    }, { variant_id: '', variant_name: '', impressions: 0, conversions: 0, conversionRate: 0 });
  }, [variant_statistics]);

  const relevanceValue = useMemo(() => {
    if (!data_timeline || !bestVariant.variant_id) return 0;

    const bestVariantData = data_timeline.filter(data => data.variant_id === bestVariant.variant_id);
    const firstHalfData = bestVariantData.slice(0, Math.ceil(bestVariantData?.length / 2));
    const secondHalfData = bestVariantData.slice(Math.ceil(bestVariantData?.length / 2));

    const firstHalfConversionRate = firstHalfData.reduce((sum, item) => sum + item.conversions, 0) / firstHalfData.reduce((sum, item) => sum + item.impressions, 0) * 100;
    const secondHalfConversionRate = secondHalfData.reduce((sum, item) => sum + item.conversions, 0) / secondHalfData.reduce((sum, item) => sum + item.impressions, 0) * 100;

    const overallRate = bestVariant.conversionRate;

    const firstHalfPercentageDifference = Math.abs((firstHalfConversionRate / overallRate) * 100 - 100);
    const secondHalfPercentageDifference = Math.abs((secondHalfConversionRate / overallRate) * 100 - 100);
    return 100 - ((firstHalfPercentageDifference + secondHalfPercentageDifference) / 2).toFixed(0);
  }, [data_timeline, bestVariant]);

  const countryData = useMemo(() => {
    const data = {};
    let totalImpressions = 0;

    if (!variant_statistics || !Array.isArray(variant_statistics)) {
      return { countries: data, totalImpressions: 0 };
    }

    variant_statistics.forEach(variant => {
      if (variant.countries) {
        Object.entries(variant.countries).forEach(([countryCode, stats]) => {
          const isStatsObject = typeof stats === 'object' && stats !== null;
          const impressionCount = isStatsObject ? (stats.count || 0) : (stats || 0);
          const conversionCount = isStatsObject ? (stats.conversions || 0) : 0;

          totalImpressions += impressionCount;

          if (!data[countryCode]) {
            data[countryCode] = {
              impressions: 0,
              conversions: 0,
              countryName: getCountryName(countryCode)
            };
          }

          data[countryCode].impressions += impressionCount;
          data[countryCode].conversions += conversionCount;
        });
      }
    });

    if (totalImpressions > 0) {
      Object.keys(data).forEach(countryCode => {
        data[countryCode].percentage = (data[countryCode].impressions / totalImpressions) * 100;
      });
    }

    return { countries: data, totalImpressions };
  }, [variant_statistics]);

  const getMarkerStyle = (percentage) => {
    const radius = percentage > 50 ? 20 :
      percentage > 30 ? 15 :
        percentage > 20 ? 12 :
          percentage > 10 ? 9 :
            percentage > 5 ? 6 : 4;

    const color = percentage > 50 ? '#4338ca' :
      percentage > 30 ? '#4f46e5' :
        percentage > 20 ? '#6366f1' :
          percentage > 10 ? '#818cf8' :
            percentage > 5 ? '#a5b4fc' : '#c7d2fe';

    return { radius, color };
  };

  if (isLoadingAllVariants) {
    return <Loading />;
  }

  // Process variant statistics for charts
  const variantChartData = useMemo(() => {
    if (!variant_statistics) return [];

    return variant_statistics.map((variant) => {
      const conversionCount = variant.conversions || 0;
      const ctr = variant.impressions > 0
        ? parseFloat((conversionCount / variant.impressions * 100).toFixed(2))
        : 0;

      return {
        name: variant.variant_name,
        impressions: variant.impressions,
        conversions: conversionCount,
        ctr: ctr,
      };
    });
  }, [variant_statistics]);

  const menuItems = [
    { id: 'test-results', label: 'Test Results' },
    { id: 'performance-overview', label: 'Performance Overview' },
    { id: 'daily-report', label: 'Daily report' },
    { id: 'geographic-distribution', label: 'Geo' },
    { id: 'os', label: 'OS' },
    { id: 'devices', label: 'Device' },
    { id: 'browsers', label: 'Browsers' },
    { id: 'languages', label: 'Language' },
    { id: 'cities', label: 'Cities' },
    { id: 'countries', label: 'Countries' },
    { id: 'utm_sources', label: 'UTM Source' },
    { id: 'utm_mediums', label: 'UTM Medium' },
    { id: 'utm_campaigns', label: 'UTM Campaign' },
    { id: 'utm_terms', label: 'UTM Term' },
    { id: 'utm_contents', label: 'UTM Content' },
  ];

  // Define section components
  const sectionComponents = {
    'test-results': (
      <div id="test-results" className="relative">
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={() => window.location.reload()}
            className="text-gray-500 hover:text-blue-500 transition-colors p-1 rounded-full hover:bg-gray-100"
            title="Refresh data"
          >
            <span className="material-symbols-outlined">refresh</span>
          </button>
        </div>
        <SummaryCards
          globalStatistics={global_statistics}
          variantStatistics={variant_statistics}
          bestVariant={bestVariant}
          relevanceValue={relevanceValue}
          maxImpressions={maxImpressions}
          impressionLimit={impressionLimit}
        />
      </div>
    ),
    'performance-overview': (
      <div id="performance-overview">
        <Card title="Performance Overview" description="Key metrics comparison across variants">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-blue-800 mb-3 w-full text-center">Impressions</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={variantChartData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }} />
                  <Bar dataKey="impressions" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-green-800 mb-3 w-full text-center">Conversions</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={variantChartData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }} />
                  <Bar dataKey="conversions" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg">
              <h3 className="text-lg font-medium text-purple-800 mb-3 w-full text-center">CTR (%)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={variantChartData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' }} />
                  <Bar dataKey="ctr" fill="#a855f7" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      </div>
    ),
    'daily-report': (
      <div id="daily-report">
        <ChartTabs
          sortedVariantData={variant_statistics}
          data_timeline={data_timeline}
          xaxis={xaxis}
        />
      </div>
    ),
    'geographic-distribution': (
      <div id="geographic-distribution" className='z-[1]'>
        <Card title="Geo" description="Visual representation of test data by country">
          <div style={{ height: '400px', width: '100%' }}>
            <MapContainer
              center={[20, 0]}
              zoom={2}
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <ZoomControl position="bottomright" />

              {Object.entries(countryData.countries).map(([countryCode, data]) => {
                const coordinates = getCountryCoordinates(countryCode);
                if (!coordinates) return null;

                const { radius, color } = getMarkerStyle(data.percentage);

                return (
                  <CircleMarker
                    key={countryCode}
                    center={coordinates}
                    radius={radius}
                    color={color}
                    fillColor={color}
                    fillOpacity={0.6}
                    weight={2}
                  >
                    <Popup>
                      <div className="p-2">
                        <h3 className="font-semibold">{data.countryName}</h3>
                        <p>Impressions: {data.impressions.toLocaleString()}</p>
                        <p>Conversions: {data.conversions.toLocaleString()}</p>
                        <p>Share: {data.percentage.toFixed(1)}%</p>
                        <p>CTR: {data.impressions > 0 ? ((data.conversions / data.impressions) * 100).toFixed(2) : 0}%</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </Card>
      </div>
    ),
  };

  // Add TabCard sections
  [
    { title: 'OS', keyName: 'os', description: 'Distribution by operating system' },
    { title: 'Device', keyName: 'devices', description: 'Distribution by device type' },
    { title: 'Browsers', keyName: 'browsers', description: 'Distribution by web browser' },
    { title: 'Language', keyName: 'languages', description: 'Distribution by user language' },
    { title: 'Cities', keyName: 'cities', dataType: 'cities', description: 'Distribution by city' },
    { title: 'Countries', keyName: 'countries', dataType: 'countries', description: 'Distribution by country' },
    { title: 'UTM Source', keyName: 'utm_sources', description: 'Distribution by traffic source' },
    { title: 'UTM Medium', keyName: 'utm_mediums', description: 'Distribution by marketing medium' },
    { title: 'UTM Campaign', keyName: 'utm_campaigns', description: 'Distribution by marketing campaign' },
    { title: 'UTM Term', keyName: 'utm_terms', description: 'Distribution by search terms' },
    { title: 'UTM Content', keyName: 'utm_contents', description: 'Distribution by ad content' },
  ].forEach(({ title, keyName, dataType, description }) => {
    sectionComponents[keyName] = (
      <div id={keyName} key={keyName}>
        <TabCard
          title={title}
          description={description}
          allData={variant_statistics}
          groupKey={keyName}
          dataType={dataType}
          testStatus={testStatus}
        />
      </div>
    );
  });

  // Get ordered section IDs
  const orderedSectionIds = orderedSections.length > 0 ? orderedSections : menuItems.map(item => item.id);

  return (
    <div className='w-full max-w-7xl mx-auto'>
      <div className='grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_250px] gap-6'>
        <div className='flex flex-col gap-6 min-w-0'>
          {orderedSectionIds.map(sectionId => {
            // Skip if section is hidden
            if (sectionVisibility[sectionId] === false) return null;

            // Check if we have a component for this section
            if (sectionComponents[sectionId]) {
              return (
                <div key={sectionId}>
                  {sectionComponents[sectionId]}
                </div>
              );
            }

            return null;
          })}
        </div>

        <div className='sticky top-20 self-start h-fit max-h-[calc(100vh-6rem)]'>
          <QuickNavigation items={menuItems} />
        </div>
      </div>
    </div>
  );
};

export default TestResults;
