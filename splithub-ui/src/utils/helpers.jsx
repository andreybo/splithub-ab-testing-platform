export const fillMissingDays = (data, startDate, endDate) => {
    const filledData = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
  
    const variantIds = [...new Set(data.map(d => d.variant_id))];
  
    while (start <= end) {
      const dateString = start.toISOString().split('T')[0];
  
      variantIds.forEach(variant_id => {
        const existingData = data.find(d => d.date === dateString && d.variant_id === variant_id);
  
        if (existingData) {
          filledData.push(existingData);
        } else {
          const variantName = data.find(d => d.variant_id === variant_id)?.variant_name || 'Unnamed Variant';
          filledData.push({
            variant_id,
            variant_name: variantName,
            date: dateString,
            impressions: 0,
            conversions: 0,
            avg_time_on_page: 0,
            avg_scroll_depth: 0,
            conversion_count_with_time: 0,
            conversion_count_with_scroll: 0,
            location: null,
            device: null,
            os: null,
            browser: null,
            language: null,
            utm_source: null,
            utm_medium: null,
            utm_campaign: null,
            utm_term: null,
            utm_content: null
          });
        }
      });
  
      start.setDate(start.getDate() + 1);
    }
  
    return filledData;
  };
  