// src/services/analytics/dataProcessor.ts

import { VariantStatistics } from './types';
import { handleNullValues, calculateSampleAwareAverage, calculateSampleAwareTotal } from './dataUtils';

/**
 * Process aggregated impression data into variant statistics
 */
export function processVariantStatistics(variantGroups: { [key: string]: any[] }): VariantStatistics[] {
  console.log('[DataProcessor] Processing variant statistics...');
  console.log('[DataProcessor] Variant groups:', Object.keys(variantGroups));

  return Object.entries(variantGroups).map(([variantId, rows]) => {
    console.log(`[DataProcessor] Processing variant ${variantId} with ${rows.length} rows`);

    // Calculate total impressions using sample-aware calculations
    const totalImpressions = calculateSampleAwareTotal(rows, 'impression_count');

    // Calculate weighted averages for engagement metrics
    const validEngagementRows = rows.filter(row => row.engagement_score !== null && row.engagement_score !== undefined && row.engagement_score > 0);
    const avgEngagementScore = calculateSampleAwareAverage(validEngagementRows, 'engagement_score');

    const validTimeRows = rows.filter(row => row.time_on_page !== null && row.time_on_page !== undefined && row.time_on_page > 0);
    const avgTimeOnPage = calculateSampleAwareAverage(validTimeRows, 'time_on_page');

    const validScrollRows = rows.filter(row => row.scroll_depth !== null && row.scroll_depth !== undefined && row.scroll_depth > 0);
    const avgScrollDepth = calculateSampleAwareAverage(validScrollRows, 'scroll_depth');

    // Calculate all additional metrics
    const avgClickCount = calculateSampleAwareAverage(rows, 'click_count');
    const avgFocusEvents = calculateSampleAwareAverage(rows, 'focus_events');
    const avgMouseMovements = calculateSampleAwareAverage(rows, 'mouse_movements');
    const avgKeyStrokes = calculateSampleAwareAverage(rows, 'key_strokes');
    const avgPageLoadTime = calculateSampleAwareAverage(rows, 'page_load_time');
    const avgViewportWidth = calculateSampleAwareAverage(rows, 'viewport_width');
    const avgViewportHeight = calculateSampleAwareAverage(rows, 'viewport_height');
    const avgSessionDuration = calculateSampleAwareAverage(rows, 'session_duration');
    const avgBounceRate = calculateSampleAwareAverage(rows, 'bounce_rate');
    const avgPageViews = calculateSampleAwareAverage(rows, 'page_views');
    const avgConversionValue = calculateSampleAwareAverage(rows, 'conversion_value');
    const avgRevenue = calculateSampleAwareAverage(rows, 'revenue');
    const avgCostPerClick = calculateSampleAwareAverage(rows, 'cost_per_click');
    const avgLifetimeValue = calculateSampleAwareAverage(rows, 'lifetime_value');
    const avgCustomMetric = calculateSampleAwareAverage(rows, 'custom_metric');

    // Build demographic breakdowns
    const demographics = buildDemographicBreakdowns(rows);

    const stats: VariantStatistics = {
      variant_id: variantId,
      total_impressions: totalImpressions,
      total_conversions: 0, // Will be calculated separately
      conversion_rate: 0, // Will be calculated after getting conversion data
      engagement_metrics: {
        avg_engagement_score: avgEngagementScore,
        avg_time_on_page: avgTimeOnPage,
        avg_scroll_depth: avgScrollDepth,
        avg_click_count: avgClickCount,
        avg_focus_events: avgFocusEvents,
        avg_mouse_movements: avgMouseMovements,
        avg_key_strokes: avgKeyStrokes,
        avg_page_load_time: avgPageLoadTime,
        avg_session_duration: avgSessionDuration,
        avg_bounce_rate: avgBounceRate,
        avg_page_views: avgPageViews
      },
      conversion_metrics: {
        avg_time_to_convert: 0, // Will be calculated from conversion events
        avg_conversion_value: avgConversionValue,
        avg_revenue: avgRevenue,
        avg_cost_per_click: avgCostPerClick,
        avg_lifetime_value: avgLifetimeValue
      },
      technical_metrics: {
        avg_viewport_width: avgViewportWidth,
        avg_viewport_height: avgViewportHeight,
        avg_custom_metric: avgCustomMetric
      },
      ...demographics
    };

    console.log(`[DataProcessor] Final stats for variant ${variantId}:`, {
      total_impressions: stats.total_impressions,
      countries_found: Object.keys(demographics.countries).length,
      devices_found: Object.keys(demographics.devices).length
    });

    return stats;
  });
}

/**
 * Build demographic breakdowns with sampling weights
 */
function buildDemographicBreakdowns(rows: any[]): Pick<VariantStatistics,
  'countries' | 'devices' | 'browsers' | 'os' | 'languages' | 'cities' |
  'utm_sources' | 'utm_mediums' | 'utm_campaigns' | 'utm_terms' | 'utm_contents' |
  'ip_addresses' | 'user_agents' | 'referrers' | 'session_ids' | 'user_ids' | 'custom_attributes'> {

  const countries: { [key: string]: number } = {};
  const devices: { [key: string]: number } = {};
  const browsers: { [key: string]: number } = {};
  const os: { [key: string]: number } = {};
  const languages: { [key: string]: number } = {};
  const cities: { [key: string]: number } = {};
  const utm_sources: { [key: string]: number } = {};
  const utm_mediums: { [key: string]: number } = {};
  const utm_campaigns: { [key: string]: number } = {};
  const utm_terms: { [key: string]: number } = {};
  const utm_contents: { [key: string]: number } = {};
  const ip_addresses: { [key: string]: number } = {};
  const user_agents: { [key: string]: number } = {};
  const referrers: { [key: string]: number } = {};
  const session_ids: { [key: string]: number } = {};
  const user_ids: { [key: string]: number } = {};
  const custom_attributes: { [key: string]: number } = {};

  rows.forEach((row, index) => {
    const weight = (parseInt(row.impression_count) || 0) * (parseInt(row._sample_interval) || 1);

    // Debug first few rows
    if (index < 3) {
      console.log(`[DataProcessor] Row ${index}:`, {
        country: row.country,
        device: row.device,
        weight: weight
      });
    }

    // Count demographics with sampling weights
    if (row.country && row.country !== 'Unknown') {
      countries[row.country] = (countries[row.country] || 0) + weight;
    }
    if (row.device && row.device !== 'Unknown') {
      devices[row.device] = (devices[row.device] || 0) + weight;
    }
    if (row.browser && row.browser !== 'Unknown') {
      browsers[row.browser] = (browsers[row.browser] || 0) + weight;
    }
    if (row.os && row.os !== 'Unknown') {
      os[row.os] = (os[row.os] || 0) + weight;
    }
    if (row.language && row.language !== 'Unknown') {
      languages[row.language] = (languages[row.language] || 0) + weight;
    }
    if (row.city && row.city !== 'Unknown') {
      cities[row.city] = (cities[row.city] || 0) + weight;
    }
    if (row.utm_source && row.utm_source !== '') {
      utm_sources[row.utm_source] = (utm_sources[row.utm_source] || 0) + weight;
    }
    if (row.utm_medium && row.utm_medium !== '') {
      utm_mediums[row.utm_medium] = (utm_mediums[row.utm_medium] || 0) + weight;
    }
    if (row.utm_campaign && row.utm_campaign !== '') {
      utm_campaigns[row.utm_campaign] = (utm_campaigns[row.utm_campaign] || 0) + weight;
    }
    if (row.utm_term && row.utm_term !== '') {
      utm_terms[row.utm_term] = (utm_terms[row.utm_term] || 0) + weight;
    }
    if (row.utm_content && row.utm_content !== '') {
      utm_contents[row.utm_content] = (utm_contents[row.utm_content] || 0) + weight;
    }
    if (row.ip_address && row.ip_address !== '') {
      ip_addresses[row.ip_address] = (ip_addresses[row.ip_address] || 0) + weight;
    }
    if (row.user_agent && row.user_agent !== '') {
      user_agents[row.user_agent] = (user_agents[row.user_agent] || 0) + weight;
    }
    if (row.referrer && row.referrer !== '') {
      referrers[row.referrer] = (referrers[row.referrer] || 0) + weight;
    }
    if (row.session_id && row.session_id !== '') {
      session_ids[row.session_id] = (session_ids[row.session_id] || 0) + weight;
    }
    if (row.user_id && row.user_id !== '') {
      user_ids[row.user_id] = (user_ids[row.user_id] || 0) + weight;
    }
    if (row.custom_attribute && row.custom_attribute !== '') {
      custom_attributes[row.custom_attribute] = (custom_attributes[row.custom_attribute] || 0) + weight;
    }
  });

  return {
    countries,
    devices,
    browsers,
    os,
    languages,
    cities,
    utm_sources,
    utm_mediums,
    utm_campaigns,
    utm_terms,
    utm_contents,
    ip_addresses,
    user_agents,
    referrers,
    session_ids,
    user_ids,
    custom_attributes
  };
}

/**
 * Process conversion data and update variant statistics
 */
export function processConversionData(variantStatistics: VariantStatistics[], conversionResult: any): void {
  if (!conversionResult || !conversionResult.data || conversionResult.data.length === 0) {
    console.log('[DataProcessor] No conversion data found');
    return;
  }

  console.log('[DataProcessor] Processing conversion data:', conversionResult.data.length, 'events');

  // Group conversions by variant and handle NULL values
  const conversionGroups: { [key: string]: any[] } = {};
  conversionResult.data.forEach((row: any) => {
    const processedRow = handleNullValues(row);
    const variantId = processedRow.variant_id || 'unknown';
    if (!conversionGroups[variantId]) {
      conversionGroups[variantId] = [];
    }
    conversionGroups[variantId].push(processedRow);
  });

  // Add conversion data to variant statistics with sampling weights
  variantStatistics.forEach(variant => {
    const conversionRows = conversionGroups[variant.variant_id] || [];
    const totalConversions = conversionRows.reduce((sum, row) => sum + (parseInt(row.conversion_count) || 0) * (parseInt(row._sample_interval) || 1), 0);

    const validConvertTimeRows = conversionRows.filter(row => row.time_to_convert !== null && row.time_to_convert !== undefined && row.time_to_convert > 0);
    const totalConvertTimeWeight = validConvertTimeRows.reduce((sum, row) => sum + (parseInt(row._sample_interval) || 1), 0);
    const avgTimeToConvert = totalConvertTimeWeight > 0 ?
      validConvertTimeRows.reduce((sum, row) => sum + (parseInt(row.time_to_convert) || 0) * (parseInt(row._sample_interval) || 1), 0) / totalConvertTimeWeight : 0;

    variant.total_conversions = totalConversions;
    variant.conversion_rate = variant.total_impressions > 0 ? (totalConversions / variant.total_impressions * 100) : 0;
    variant.conversion_metrics.avg_time_to_convert = avgTimeToConvert;

    // Process conversion demographic breakdowns
    processConversionDemographics(variant, conversionRows);

    console.log(`[DataProcessor] Updated variant ${variant.variant_id} with conversions:`, {
      conversions: totalConversions,
      conversion_rate: variant.conversion_rate.toFixed(2) + '%',
      avg_time_to_convert: avgTimeToConvert,
      conversion_rows_processed: conversionRows.length
    });
  });
}

/**
 * Process conversion demographics and add them to existing demographic breakdowns
 */
function processConversionDemographics(variant: VariantStatistics, conversionRows: any[]): void {
  console.log(`[DataProcessor] Processing conversion demographics for variant ${variant.variant_id}, ${conversionRows.length} conversion rows`);

  // Initialize conversion demographics storage if it doesn't exist
  if (!variant.conversion_demographics) {
    variant.conversion_demographics = {
      countries: {},
      devices: {},
      browsers: {},
      os: {},
      languages: {},
      cities: {},
      utm_sources: {},
      utm_mediums: {},
      utm_campaigns: {},
      utm_terms: {},
      utm_contents: {}
    };
  }

  // Process each conversion row and aggregate by demographics
  conversionRows.forEach(row => {
    const weight = parseInt(row._sample_interval) || 1;
    const conversionCount = (parseInt(row.conversion_count) || 0) * weight;

    console.log(`[DataProcessor] Processing conversion row:`, {
      variant_id: row.variant_id,
      country: row.country,
      device: row.device,
      weight: weight,
      conversionCount: conversionCount
    });

    // Countries
    if (row.country && row.country !== 'Unknown' && row.country !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.countries[row.country] =
        (variant.conversion_demographics.countries[row.country] || 0) + conversionCount;
    }

    // Devices
    if (row.device && row.device !== 'Unknown' && row.device !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.devices[row.device] =
        (variant.conversion_demographics.devices[row.device] || 0) + conversionCount;
    }

    // Operating Systems
    if (row.os && row.os !== 'Unknown' && row.os !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.os[row.os] =
        (variant.conversion_demographics.os[row.os] || 0) + conversionCount;
    }

    // Browsers
    if (row.browser && row.browser !== 'Unknown' && row.browser !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.browsers[row.browser] =
        (variant.conversion_demographics.browsers[row.browser] || 0) + conversionCount;
    }

    // Languages
    if (row.language && row.language !== 'Unknown' && row.language !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.languages[row.language] =
        (variant.conversion_demographics.languages[row.language] || 0) + conversionCount;
    }

    // Cities
    if (row.city && row.city !== 'Unknown' && row.city !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.cities[row.city] =
        (variant.conversion_demographics.cities[row.city] || 0) + conversionCount;
    }

    // UTM Sources
    if (row.utm_source && row.utm_source !== 'Unknown' && row.utm_source !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.utm_sources[row.utm_source] =
        (variant.conversion_demographics.utm_sources[row.utm_source] || 0) + conversionCount;
    }

    // UTM Mediums
    if (row.utm_medium && row.utm_medium !== 'Unknown' && row.utm_medium !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.utm_mediums[row.utm_medium] =
        (variant.conversion_demographics.utm_mediums[row.utm_medium] || 0) + conversionCount;
    }

    // UTM Campaigns
    if (row.utm_campaign && row.utm_campaign !== 'Unknown' && row.utm_campaign !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.utm_campaigns[row.utm_campaign] =
        (variant.conversion_demographics.utm_campaigns[row.utm_campaign] || 0) + conversionCount;
    }

    // UTM Terms
    if (row.utm_term && row.utm_term !== 'Unknown' && row.utm_term !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.utm_terms[row.utm_term] =
        (variant.conversion_demographics.utm_terms[row.utm_term] || 0) + conversionCount;
    }

    // UTM Contents
    if (row.utm_content && row.utm_content !== 'Unknown' && row.utm_content !== '' && variant.conversion_demographics) {
      variant.conversion_demographics.utm_contents[row.utm_content] =
        (variant.conversion_demographics.utm_contents[row.utm_content] || 0) + conversionCount;
    }
  });

  console.log(`[DataProcessor] ✅ Added conversion demographics for variant ${variant.variant_id}:`, variant.conversion_demographics);
}
