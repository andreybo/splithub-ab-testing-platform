import React, { useState } from 'react';

const groupBy = (array, key) => {
  return array.reduce((result, currentValue) => {
    let value = currentValue[key];
    if (!value || typeof value !== 'object') return result;

    Object.entries(value).forEach(([v, metrics]) => {
      v = v.trim();
      if (v.toLowerCase() === 'unknown') return; // Skip "unknown" values
      if (!result[v]) {
        result[v] = { count: 0, conversions: 0, ctr: 0 };
      }
      result[v].count += metrics.count || 0;
      result[v].conversions += metrics.conversions || 0;
      // Use backend CTR if available, otherwise calculate it
      if (metrics.ctr !== undefined) {
        // If we have multiple variants, we need to weighted average the CTR
        const totalImpressions = result[v].count;
        const currentImpressions = metrics.count || 0;
        if (totalImpressions > 0) {
          result[v].ctr = ((result[v].ctr * (totalImpressions - currentImpressions)) + (metrics.ctr * currentImpressions)) / totalImpressions;
        }
      } else {
        // Fallback to calculation if backend CTR not available
        result[v].ctr = result[v].count > 0 ? (result[v].conversions / result[v].count) * 100 : 0;
      }
    });
    return result;
  }, {});
};

const calculateCTR = (count, conversions) => {
  return count > 0 ? (conversions / count) * 100 : 0;
};

const RenderGroupedData = ({ data, groupKey, initialVisibleItems = 5, selectedMetric = 'count' }) => {
  const [visibleItems, setVisibleItems] = useState(initialVisibleItems);
  const [searchTerm, setSearchTerm] = useState('');

  const handleShowMore = () => {
    setVisibleItems(visibleItems + initialVisibleItems);
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setVisibleItems(initialVisibleItems); // Reset visible items on search
  };

  const groupedData = groupBy(data, groupKey);
  const filteredData = Object.entries(groupedData).filter(([name]) =>
    name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const itemsToShow = filteredData
    .sort((a, b) => {
      if (selectedMetric === 'ctr') {
        return b[1].ctr - a[1].ctr; // Use pre-calculated CTR
      }
      return b[1][selectedMetric] - a[1][selectedMetric];
    })
    .slice(0, visibleItems);

  return (
    <div>
      <input
        type="text"
        value={searchTerm}
        onChange={handleSearchChange}
        placeholder="Search..."
        className="w-full border-l-0 border-r-0 border-t-0 border-b-[1px] border-gray-400 text-sm placeholder:text-m px-0 py-2 mb-4 placeholder:text-gray-400"
      />
      <ul className='grouped-data-list !flex !flex-col gap-2'>
        {itemsToShow.map(([name, metrics]) => (
          <li className="grouped-data-item flex flex-row justify-between" key={`${groupKey}tb-${name}`}>
            <p className='text-ellipsis overflow-hidden block whitespace-nowrap pr-4'>{name}</p>
            <b>
              {selectedMetric === 'ctr'
                ? `${metrics.ctr.toFixed(2)}%` // Use pre-calculated CTR
                : metrics[selectedMetric]}
            </b>
          </li>
        ))}
        {visibleItems < filteredData.length && (
          <li>
            <button onClick={handleShowMore} className="text-gray-500 underline mt-2">Show More</button>
          </li>
        )}
      </ul>
    </div>
  );
};

export default RenderGroupedData;
