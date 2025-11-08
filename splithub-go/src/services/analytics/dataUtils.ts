// src/services/analytics/dataUtils.ts

/**
 * Utility functions for data processing and transformation
 */

/**
 * Handle NULL values since Analytics Engine doesn't support them
 */
export function handleNullValues(row: any): any {
  const processed = { ...row };

  // String fields - replace null/undefined with appropriate defaults
  processed.country = processed.country || 'Unknown';
  processed.device = processed.device || 'Unknown';
  processed.os = processed.os || 'Unknown';
  processed.browser = processed.browser || 'Unknown';
  processed.city = processed.city || 'Unknown';
  processed.language = processed.language || 'Unknown';
  processed.utm_source = processed.utm_source || '';
  processed.utm_medium = processed.utm_medium || '';
  processed.utm_campaign = processed.utm_campaign || '';
  processed.utm_term = processed.utm_term || '';
  processed.utm_content = processed.utm_content || '';
  processed.ip_address = processed.ip_address || '';
  processed.user_agent = processed.user_agent || '';
  processed.referrer = processed.referrer || '';
  processed.session_id = processed.session_id || '';
  processed.user_id = processed.user_id || '';
  processed.custom_attribute = processed.custom_attribute || '';

  // Numeric fields - replace null/undefined with 0 or 1 for counts
  processed.impression_count = processed.impression_count || 1;
  processed.engagement_score = processed.engagement_score || 0;
  processed.time_on_page = processed.time_on_page || 0;
  processed.scroll_depth = processed.scroll_depth || 0;
  processed.time_to_convert = processed.time_to_convert || 0;
  processed.click_count = processed.click_count || 0;
  processed.focus_events = processed.focus_events || 0;
  processed.mouse_movements = processed.mouse_movements || 0;
  processed.key_strokes = processed.key_strokes || 0;
  processed.page_load_time = processed.page_load_time || 0;
  processed.viewport_width = processed.viewport_width || 0;
  processed.viewport_height = processed.viewport_height || 0;
  processed.session_duration = processed.session_duration || 0;
  processed.bounce_rate = processed.bounce_rate || 0;
  processed.page_views = processed.page_views || 0;
  processed.conversion_value = processed.conversion_value || 0;
  processed.revenue = processed.revenue || 0;
  processed.cost_per_click = processed.cost_per_click || 0;
  processed.lifetime_value = processed.lifetime_value || 0;
  processed.custom_metric = processed.custom_metric || 0;

  return processed;
}

/**
 * Round timestamp to nearest 5-minute interval for better time-series aggregation
 * Cloudflare recommends this for time-series optimization
 */
export function roundToNearestInterval(timestamp: number = Date.now(), intervalMs: number = 300000): number {
  return Math.floor(timestamp / intervalMs) * intervalMs;
}

/**
 * Calculate sample-aware weighted average that accounts for sampling
 * Uses custom averaging functions as recommended by Cloudflare
 */
export function calculateSampleAwareAverage(data: any[], valueField: string, countField: string = 'impression_count'): number {
  if (!data || data.length === 0) return 0;

  const totalWeight = data.reduce((sum, row) => {
    const count = parseInt(row[countField]) || 0;
    const sampleInterval = parseInt(row._sample_interval) || 1;
    return sum + (count * sampleInterval);
  }, 0);

  if (totalWeight === 0) return 0;

  const weightedSum = data.reduce((sum, row) => {
    const value = parseFloat(row[valueField]) || 0;
    const count = parseInt(row[countField]) || 0;
    const sampleInterval = parseInt(row._sample_interval) || 1;
    return sum + (value * count * sampleInterval);
  }, 0);

  return weightedSum / totalWeight;
}

/**
 * Calculate sample-aware totals using _sample_interval for accurate counts
 * Essential for sampled data as recommended by Cloudflare
 */
export function calculateSampleAwareTotal(data: any[], countField: string = 'impression_count'): number {
  if (!data || data.length === 0) return 0;

  return data.reduce((sum, row) => {
    const count = parseInt(row[countField]) || 0;
    const sampleInterval = parseInt(row._sample_interval) || 1;
    return sum + (count * sampleInterval);
  }, 0);
}
