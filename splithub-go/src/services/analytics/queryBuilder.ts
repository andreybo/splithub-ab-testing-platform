// src/services/analytics/queryBuilder.ts

/**
 * Query building utilities for Analytics Engine
 * Following Cloudflare's recommended query patterns
 */

/**
 * Build optimized query with consistent field ordering and filtering
 */
export function buildOptimizedQuery(testId: string, eventType: string, additionalFields: string[] = [], whereClause: string = ''): string {
  const baseFields = [
    'blob2 as test_id',
    'blob3 as variant_id',
    'blob1 as event_type',
    'blob4 as country',
    'blob5 as device',
    'blob6 as os',
    'blob7 as browser',
    'blob8 as utm_source',
    'blob9 as utm_medium',
    'blob10 as utm_campaign',
    'blob11 as city',
    'blob12 as utm_term',
    'blob13 as utm_content',
    'blob14 as language',
    'blob15 as ip_address',
    '_sample_interval',
    'double1 as count',
    'double2 as engagement_score',
    'double3 as time_on_page',
    'double4 as scroll_depth',
    'double5 as rounded_timestamp',
    'timestamp'
  ];

  const allFields = [...baseFields, ...additionalFields];
  const fieldList = allFields.join(', ');

  const baseWhere = `blob2 = '${testId}' AND blob1 = '${eventType}'`;
  const fullWhere = whereClause ? `${baseWhere} AND ${whereClause}` : baseWhere;

  return `
    SELECT ${fieldList}
    FROM splithub
    WHERE ${fullWhere}
    ORDER BY blob3, timestamp
  `;
}

/**
 * Build time-optimized query using rounded timestamps for efficient time-series analysis
 */
export function buildTimeSeriesQuery(testId: string, eventType: string, timeframe: string = '7d'): string {
  const timeInterval = timeframe === '24h' ? '1' : '7';

  return `
    SELECT 
      blob3 as variant_id,
      timestamp,
      double5 as rounded_timestamp,
      _sample_interval,
      double1 as count,
      double2 as engagement_score,
      double3 as time_on_page,
      double4 as scroll_depth
    FROM splithub
    WHERE blob2 = '${testId}' 
      AND blob1 = '${eventType}' 
      AND timestamp >= NOW() - INTERVAL '${timeInterval}' DAY
    ORDER BY rounded_timestamp, blob3
  `;
}

/**
 * Build aggregation query for impression data
 * DEPRECATED: Use buildOptimizedAggregationQuery instead for better performance
 */
export function buildAggregationQuery(testId: string): string {
  return `
    SELECT 
      blob3 as variant_id,
      blob4 as country,
      blob5 as device,
      blob6 as os,
      blob7 as browser,
      blob8 as utm_source,
      blob9 as utm_medium,
      blob10 as utm_campaign,
      blob11 as city,
      blob12 as utm_term,
      blob13 as utm_content,
      blob14 as language,
      blob15 as ip_address,
      blob16 as user_agent,
      blob17 as referrer,
      blob18 as session_id,
      blob19 as user_id,
      blob20 as custom_attribute,
      _sample_interval,
      double1 as impression_count,
      double2 as engagement_score,
      double3 as time_on_page,
      double4 as scroll_depth,
      double5 as time_to_convert,
      double6 as click_count,
      double7 as focus_events,
      double8 as mouse_movements,
      double9 as key_strokes,
      double10 as page_load_time,
      double11 as viewport_width,
      double12 as viewport_height,
      double13 as session_duration,
      double14 as bounce_rate,
      double15 as page_views,
      double16 as conversion_value,
      double17 as revenue,
      double18 as cost_per_click,
      double19 as lifetime_value,
      double20 as custom_metric
    FROM splithub
    WHERE blob2 = '${testId}' AND blob1 = 'impression'
  `;
}

/**
 * Build conversion query for conversion data
 */
export function buildConversionQuery(variantIds: string[]): string {
  const variantIdsStr = variantIds.map(id => `'${id}'`).join(', ');

  return `
    SELECT 
      blob3 as variant_id,
      blob4 as country,
      blob5 as device,
      blob6 as os,
      blob7 as browser,
      blob8 as utm_source,
      blob9 as utm_medium,
      blob10 as utm_campaign,
      blob11 as city,
      blob12 as utm_term,
      blob13 as utm_content,
      blob14 as language,
      blob15 as ip_address,
      blob16 as user_agent,
      blob17 as referrer,
      blob18 as session_id,
      blob19 as user_id,
      blob20 as custom_attribute,
      _sample_interval,
      double1 as conversion_count,
      double2 as engagement_score,
      double3 as time_on_page,
      double4 as scroll_depth,
      double5 as time_to_convert,
      double6 as click_count,
      double7 as focus_events,
      double8 as mouse_movements,
      double9 as key_strokes,
      double10 as page_load_time,
      double11 as viewport_width,
      double12 as viewport_height,
      double13 as session_duration,
      double14 as bounce_rate,
      double15 as page_views,
      double16 as conversion_value,
      double17 as revenue,
      double18 as cost_per_click,
      double19 as lifetime_value,
      double20 as custom_metric
    FROM splithub
    WHERE blob3 IN (${variantIdsStr}) AND blob1 = 'conversion'
  `;
}

/**
 * Build breakdown query for specific metrics
 */
export function buildBreakdownQuery(testId: string, metricField: string, metric: string, eventType: string = 'impression', variantIds: string[] = []): string {
  if (eventType === 'conversion') {
    // For conversions, we need to use variant_id since conversions don't have test_id
    // Use the provided variant IDs directly
    if (!variantIds || variantIds.length === 0) {
      console.warn('[buildBreakdownQuery] No variant IDs provided for conversion query');
      return `SELECT blob3 as variant_id, ${metricField} as ${metric}_value, _sample_interval, double1 as ${eventType}_count FROM splithub WHERE 1=0`; // Return empty result
    }

    const variantIdsStr = variantIds.map(id => `'${id}'`).join(', ');

    return `
      SELECT 
        blob3 as variant_id,
        ${metricField} as ${metric}_value,
        _sample_interval,
        double1 as ${eventType}_count
      FROM splithub
      WHERE blob3 IN (${variantIdsStr}) 
        AND blob1 = '${eventType}' 
        AND ${metricField} IS NOT NULL 
        AND ${metricField} != '' 
        AND ${metricField} != 'Unknown'
      ORDER BY blob3
    `;
  } else {
    // For impressions, use test_id as before
    return `
      SELECT 
        blob3 as variant_id,
        ${metricField} as ${metric}_value,
        _sample_interval,
        double1 as ${eventType}_count
      FROM splithub
      WHERE blob2 = '${testId}' 
        AND blob1 = '${eventType}' 
        AND ${metricField} IS NOT NULL 
        AND ${metricField} != '' 
        AND ${metricField} != 'Unknown'
      ORDER BY blob3
    `;
  }
}

/**
 * Build timeline query for impression data
 */
export function buildImpressionTimelineQuery(testId: string): string {
  return `
    SELECT 
      blob3 as variant_id,
      timestamp,
      _sample_interval,
      double1 as impression_count
    FROM splithub
    WHERE blob2 = '${testId}' 
      AND blob1 = 'impression' 
      AND timestamp >= NOW() - INTERVAL '30' DAY
    ORDER BY timestamp, blob3
  `;
}

/**
 * Build timeline query for conversion data
 */
export function buildConversionTimelineQuery(testId: string): string {
  return `
    SELECT 
      blob3 as variant_id,
      timestamp,
      _sample_interval,
      double1 as conversion_count
    FROM splithub
    WHERE blob3 IN (SELECT DISTINCT blob3 FROM splithub WHERE blob2 = '${testId}' AND blob1 = 'impression') 
      AND blob1 = 'conversion' 
      AND timestamp >= NOW() - INTERVAL '30' DAY
    ORDER BY timestamp, blob3
  `;
}

/**
 * Build basic metrics query for scheduler monitoring
 */
export function buildBasicMetricsQuery(testId: string): string {
  return `
    SELECT 
      blob1 as event_type,
      _sample_interval,
      double1 as value
    FROM splithub 
    WHERE blob2 = '${testId}'
      AND timestamp >= NOW() - INTERVAL '3' MONTH
      AND (blob1 = 'impression' OR blob1 = 'conversion')
  `;
}

/**
 * Build test data check query
 */
export function buildTestDataCheckQuery(): string {
  return `
    SELECT 
      blob1,
      blob2,
      timestamp
    FROM splithub
    LIMIT 1
  `;
}

/**
 * Build event types query
 */
export function buildEventTypesQuery(testId: string): string {
  return `
    SELECT blob1 as event_type
    FROM splithub 
    WHERE blob2 = '${testId}'
  `;
}

/**
 * ===== OPTIMIZED QUERIES FOR PRODUCTION =====
 * These queries use proper sampling, aggregation, and limits for performance
 */

/**
 * Build optimized aggregation query with sampling and limits
 */
export function buildOptimizedAggregationQuery(testId: string, days: number = 7): string {
  return `
    SELECT 
      blob3 as variant_id,
      blob1 as event_type,
      SUM(_sample_interval) as total_events,
      SUM(_sample_interval * double3) / SUM(_sample_interval) as avg_time_on_page,
      SUM(_sample_interval * double4) / SUM(_sample_interval) as avg_scroll_depth,
      SUM(_sample_interval * double2) / SUM(_sample_interval) as avg_engagement_score
    FROM splithub
    WHERE blob2 = '${testId}'
      AND timestamp > NOW() - INTERVAL '${days}' DAY
      AND blob1 IN ('impression', 'conversion')
    GROUP BY variant_id, event_type
    ORDER BY total_events DESC
    LIMIT 50
  `;
}

/**
 * Build optimized timeline query with daily aggregation
 */
export function buildOptimizedTimelineQuery(testId: string, days: number = 30): string {
  return `
    SELECT 
      toStartOfInterval(timestamp, INTERVAL '1' DAY) as day,
      blob3 as variant_id,
      blob1 as event_type,
      SUM(_sample_interval) as events_count
    FROM splithub
    WHERE blob2 = '${testId}' 
      AND timestamp > NOW() - INTERVAL '${days}' DAY
      AND blob1 IN ('impression', 'conversion')
    GROUP BY day, variant_id, event_type
    ORDER BY day DESC, variant_id, event_type
    LIMIT 200
  `;
}

/**
 * Build optimized summary query for test overview
 */
export function buildOptimizedSummaryQuery(testId: string): string {
  return `
    SELECT 
      blob1 as event_type,
      SUM(_sample_interval) as total_events,
      COUNT(DISTINCT blob3) as unique_variants,
      SUM(_sample_interval * double3) / SUM(_sample_interval) as avg_time_on_page,
      SUM(_sample_interval * double4) / SUM(_sample_interval) as avg_scroll_depth
    FROM splithub
    WHERE blob2 = '${testId}'
    GROUP BY event_type
    ORDER BY total_events DESC
    LIMIT 10
  `;
}

/**
 * Build optimized device/country breakdown query
 */
export function buildOptimizedBreakdownQuery(testId: string, days: number = 7): string {
  return `
    SELECT 
      blob4 as country,
      blob5 as device,
      blob6 as os,
      blob7 as browser,
      SUM(_sample_interval) as total_events
    FROM splithub
    WHERE blob2 = '${testId}'
      AND timestamp > NOW() - INTERVAL '${days}' DAY
      AND blob1 = 'impression'
      AND blob4 != ''
      AND blob5 != ''
    GROUP BY country, device, os, browser
    ORDER BY total_events DESC
    LIMIT 30
  `;
}
