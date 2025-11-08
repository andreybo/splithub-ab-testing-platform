// src/services/analytics/analyticsEngineService.ts

import { Env } from '../../types';
import {
  AggregatedTestData,
  TestMetrics,
  TimelineData,
  ImpressionData,
  ConversionData,
  VariantStatistics,
  AnalyticsEngineRow,
  AnalyticsEngineResponse
} from './types';
import { handleNullValues } from './dataUtils';
import {
  buildAggregationQuery,
  buildConversionQuery,
  buildBreakdownQuery,
  buildImpressionTimelineQuery,
  buildConversionTimelineQuery,
  buildBasicMetricsQuery,
  buildTestDataCheckQuery,
  buildEventTypesQuery,
  buildOptimizedAggregationQuery,
  buildOptimizedTimelineQuery,
  buildOptimizedSummaryQuery,
  buildOptimizedBreakdownQuery
} from './queryBuilder';
import { processVariantStatistics, processConversionData } from './dataProcessor';
import { AnalyticsEventLogger } from './eventLogger';

/**
 * Analytics Engine Service for Cloudflare Workers
 * 
 * IMPORTANT: Cloudflare Analytics Engine has limited SQL syntax:
 * - No COUNT(), SUM(), AVG() aggregation functions
 * - No GROUP BY clauses  
 * - No CASE statements
 * - Limited WHERE conditions
 * 
 * Complete Blob field mappings (all 20 fields):
 * blob1=event_type, blob2=test_id, blob3=variant_id, blob4=country, blob5=device, blob6=os, blob7=browser
 * blob8=utm_source, blob9=utm_medium, blob10=utm_campaign, blob11=city, blob12=utm_term, blob13=utm_content, blob14=language
 * blob15=ip_address, blob16=user_agent, blob17=referrer, blob18=session_id, blob19=user_id, blob20=custom_attribute
 * 
 * Complete Double field mappings (all 20 fields):
 * double1=count, double2=engagement_score, double3=time_on_page, double4=scroll_depth, double5=time_to_convert
 * double6=click_count, double7=focus_events, double8=mouse_movements, double9=key_strokes, double10=page_load_time
 * double11=viewport_width, double12=viewport_height, double13=session_duration, double14=bounce_rate, double15=page_views
 * double16=conversion_value, double17=revenue, double18=cost_per_click, double19=lifetime_value, double20=custom_metric
 */

export class AnalyticsEngineService {
  private env: Env;
  private eventLogger: AnalyticsEventLogger;

  constructor(env: Env) {
    this.env = env;
    this.eventLogger = new AnalyticsEventLogger(env);
  }

  /**
   * Execute a SQL query against Cloudflare Analytics Engine
   */
  async executeQuery(query: string): Promise<AnalyticsEngineResponse> {
    // Check for required credentials
    if (!this.env.ACCOUNT_ID || !this.env.CLOUDFLARE_API_TOKEN) {
      throw new Error('Missing required Cloudflare credentials: ACCOUNT_ID and CLOUDFLARE_API_TOKEN must be set');
    }

    console.log('[AnalyticsEngineService] Executing query against Analytics Engine:', query.substring(0, 100) + '...');

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${this.env.ACCOUNT_ID}/analytics_engine/sql`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.env.CLOUDFLARE_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: query,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[AnalyticsEngineService] API error:', response.status, errorText);
      throw new Error(`Analytics Engine API error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('[AnalyticsEngineService] Query result:', result);
    return result as AnalyticsEngineResponse;
  }

  /**
   * Get aggregated test data for a specific test (OPTIMIZED VERSION)
   * Uses proper sampling, aggregation, and limits for performance
   */
  async getOptimizedAggregatedTestData(testId: string, days: number = 7): Promise<AggregatedTestData> {
    console.log('[AnalyticsEngineService] ===============================');
    console.log('[AnalyticsEngineService] Getting OPTIMIZED aggregated data for testId:', testId, 'days:', days);
    console.log('[AnalyticsEngineService] ===============================');

    try {
      // Use optimized queries with proper sampling and limits
      const [summaryResult, aggregationResult, timelineResult, breakdownResult] = await Promise.all([
        this.executeQuery(buildOptimizedSummaryQuery(testId)),
        this.executeQuery(buildOptimizedAggregationQuery(testId, days)),
        this.executeQuery(buildOptimizedTimelineQuery(testId, Math.min(days, 30))),
        this.executeQuery(buildOptimizedBreakdownQuery(testId, days))
      ]);

      if (!summaryResult || !summaryResult.data || summaryResult.data.length === 0) {
        console.log('[AnalyticsEngineService] ❌ No data found for test:', testId);
        return {
          variant_statistics: [],
          timeline_data: [],
          debug_info: {
            test_id: testId,
            found_data: false,
            error: 'No data found in Analytics Engine',
            queries_executed: 4
          }
        };
      }

      console.log('[AnalyticsEngineService] ✅ Found optimized data for test:', testId);
      console.log('[AnalyticsEngineService] Summary data rows:', summaryResult.data?.length || 0);
      console.log('[AnalyticsEngineService] Aggregation data rows:', aggregationResult.data?.length || 0);
      console.log('[AnalyticsEngineService] Timeline data rows:', timelineResult.data?.length || 0);
      console.log('[AnalyticsEngineService] Breakdown data rows:', breakdownResult.data?.length || 0);

      // Process the aggregated data
      const processedData = this.processOptimizedData(
        aggregationResult.data || [],
        timelineResult.data || [],
        breakdownResult.data || []
      );

      return {
        variant_statistics: processedData.variant_statistics,
        timeline_data: processedData.timeline_data,
        debug_info: {
          test_id: testId,
          found_data: true,
          queries_executed: 4,
          data_summary: summaryResult.data || [],
          optimization_applied: true,
          days_analyzed: days
        }
      };

    } catch (error) {
      console.error('[AnalyticsEngineService] Error in optimized aggregation:', error);
      return {
        variant_statistics: [],
        timeline_data: [],
        debug_info: {
          test_id: testId,
          found_data: false,
          error: error instanceof Error ? error.message : String(error),
          optimization_applied: true
        }
      };
    }
  }

  /**
   * Process optimized data from multiple queries
   */
  private processOptimizedData(
    aggregationData: AnalyticsEngineRow[],
    timelineData: AnalyticsEngineRow[],
    breakdownData: AnalyticsEngineRow[]
  ): { variant_statistics: VariantStatistics[]; timeline_data: TimelineData[] } {
    const variant_statistics: VariantStatistics[] = [];
    const timeline_data: TimelineData[] = [];

    // Group aggregation data by variant
    const variantGroups: { [key: string]: AnalyticsEngineRow[] } = {};
    aggregationData.forEach(row => {
      const variantId = row.variant_id || 'unknown';
      if (!variantGroups[variantId]) {
        variantGroups[variantId] = [];
      }
      variantGroups[variantId].push(row);
    });

    // Process each variant
    Object.keys(variantGroups).forEach(variantId => {
      const variantRows = variantGroups[variantId];

      let totalImpressions = 0;
      let totalConversions = 0;
      let totalTimeOnPage = 0;
      let totalScrollDepth = 0;
      let totalEngagement = 0;

      variantRows.forEach(row => {
        if (row.event_type === 'impression') {
          totalImpressions += parseInt(String(row.total_events || 0)) || 0;
          totalTimeOnPage += parseFloat(String(row.avg_time_on_page || 0)) || 0;
          totalScrollDepth += parseFloat(String(row.avg_scroll_depth || 0)) || 0;
          totalEngagement += parseFloat(String(row.avg_engagement_score || 0)) || 0;
        } else if (row.event_type === 'conversion') {
          totalConversions += parseInt(String(row.total_events || 0)) || 0;
        }
      });

      // Create a complete VariantStatistics object with all required fields
      const variantStat: VariantStatistics = {
        variant_id: variantId,
        total_impressions: totalImpressions,
        total_conversions: totalConversions,
        conversion_rate: totalImpressions > 0 ? (totalConversions / totalImpressions * 100) : 0,
        engagement_metrics: {
          avg_engagement_score: totalEngagement,
          avg_time_on_page: totalTimeOnPage,
          avg_scroll_depth: totalScrollDepth,
          avg_click_count: 0,
          avg_focus_events: 0,
          avg_mouse_movements: 0,
          avg_key_strokes: 0,
          avg_page_load_time: 0,
          avg_session_duration: 0,
          avg_bounce_rate: 0,
          avg_page_views: 0
        },
        conversion_metrics: {
          avg_time_to_convert: 0,
          avg_conversion_value: 0,
          avg_revenue: 0,
          avg_cost_per_click: 0,
          avg_lifetime_value: 0
        },
        technical_metrics: {
          avg_viewport_width: 0,
          avg_viewport_height: 0,
          avg_custom_metric: 0
        },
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
        utm_contents: {},
        ip_addresses: {},
        user_agents: {},
        referrers: {},
        session_ids: {},
        user_ids: {},
        custom_attributes: {}
      };

      variant_statistics.push(variantStat);
    });

    // Process timeline data
    timelineData.forEach(row => {
      const eventsCount = parseInt(String(row.events_count || 0)) || 0;
      let impressions = 0;
      let conversions = 0;

      if (row.event_type === 'impression') {
        impressions = eventsCount;
      } else if (row.event_type === 'conversion') {
        conversions = eventsCount;
      }

      timeline_data.push({
        variant_id: row.variant_id || 'unknown',
        day: row.day || new Date().toISOString().split('T')[0],
        impressions,
        conversions,
        ctr: impressions > 0 ? conversions / impressions : 0
      });
    });

    return { variant_statistics, timeline_data };
  }

  /**
   * Get aggregated test data for a specific test
   */
  async getAggregatedTestData(testId: string): Promise<AggregatedTestData> {
    console.log('[AnalyticsEngineService] ===============================');
    console.log('[AnalyticsEngineService] Getting aggregated data for testId:', testId);
    console.log('[AnalyticsEngineService] Environment check:', {
      hasAccountId: !!this.env.ACCOUNT_ID,
      hasApiToken: !!this.env.CLOUDFLARE_API_TOKEN,
      hasAnalyticsEngine: !!this.env.ANALYTICS_ENGINE,
      accountId: this.env.ACCOUNT_ID?.substring(0, 8) + '...',
      apiToken: this.env.CLOUDFLARE_API_TOKEN?.substring(0, 10) + '...'
    });
    console.log('[AnalyticsEngineService] ===============================');

    try {
      // First, check if we have ANY data for this test
      const testDataCheck = await this.executeQuery(buildTestDataCheckQuery());

      if (!testDataCheck || !testDataCheck.data || testDataCheck.data.length === 0) {
        console.log('[AnalyticsEngineService] ❌ NO DATA FOUND in Analytics Engine');
        return {
          variant_statistics: [],
          timeline_data: [],
          debug_info: {
            test_id: testId,
            found_data: false,
            error: 'No data found in Analytics Engine'
          }
        };
      }

      console.log('[AnalyticsEngineService] ✅ Found data in Analytics Engine');

      // Get impression data
      const aggregationQuery = buildAggregationQuery(testId);
      const result = await this.executeQuery(aggregationQuery);

      if (!result || !result.data || result.data.length === 0) {
        console.log('[AnalyticsEngineService] ❌ No impression data found for test:', testId);

        // Check what event types we actually have
        const eventTypesResult = await this.executeQuery(buildEventTypesQuery(testId));
        const eventTypeCounts: { [key: string]: number } = {};
        if (eventTypesResult.data) {
          eventTypesResult.data.forEach((row: AnalyticsEngineRow) => {
            const eventType = row.event_type || 'unknown';
            eventTypeCounts[eventType] = (eventTypeCounts[eventType] || 0) + 1;
          });
        }

        return {
          variant_statistics: [],
          timeline_data: [],
          debug_info: {
            test_id: testId,
            found_data: true,
            found_impressions: false,
            available_event_types: eventTypeCounts,
            error: 'No impression data found despite having events'
          }
        };
      }

      console.log('[AnalyticsEngineService] ✅ Successfully retrieved impression data');
      console.log('[AnalyticsEngineService] Total rows:', result.data?.length || 0);

      // Group and aggregate data by variant
      const variantGroups: { [key: string]: AnalyticsEngineRow[] } = {};
      if (result.data) {
        result.data.forEach((row: AnalyticsEngineRow) => {
          const processedRow = handleNullValues(row);
          const variantId = processedRow.variant_id || 'unknown';
          if (!variantGroups[variantId]) {
            variantGroups[variantId] = [];
          }
          variantGroups[variantId].push(processedRow);
        });
      }

      // Process variant statistics
      const variantStatistics = processVariantStatistics(variantGroups);

      // Get conversion data
      const variantIds = Array.from(new Set(variantStatistics.map(v => v.variant_id)));
      if (variantIds.length > 0) {
        const conversionQuery = buildConversionQuery(variantIds);
        const conversionResult = await this.executeQuery(conversionQuery);
        processConversionData(variantStatistics, conversionResult);
      }

      // Get timeline data
      const timelineData = await this.getTimelineData(testId, '7d');

      console.log('[AnalyticsEngineService] ===============================');

      return {
        variant_statistics: variantStatistics,
        timeline_data: timelineData,
        debug_info: {
          test_id: testId,
          found_data: true,
          found_impressions: true,
          variants_count: variantStatistics.length,
          total_impressions: variantStatistics.reduce((sum, v) => sum + v.total_impressions, 0),
          total_conversions: variantStatistics.reduce((sum, v) => sum + v.total_conversions, 0),
          timeline_entries: timelineData.length
        }
      };

    } catch (error) {
      console.error('[AnalyticsEngineService] Error getting aggregated data:', error);
      throw error;
    }
  }

  /**
   * Get breakdown data by metric for a specific test
   */
  async getBreakdownData(testId: string, metric: string): Promise<any[]> {
    console.log('[AnalyticsEngineService] Getting breakdown data for metric:', metric, 'test:', testId);

    try {
      // Map frontend metric names to Analytics Engine blob fields
      const metricFieldMap: { [key: string]: string } = {
        'countries': 'blob4',
        'devices': 'blob5',
        'os': 'blob6',
        'browsers': 'blob7',
        'utm_sources': 'blob8',
        'utm_mediums': 'blob9',
        'utm_campaigns': 'blob10',
        'cities': 'blob11',
        'utm_terms': 'blob12',
        'utm_contents': 'blob13',
        'languages': 'blob14',
        'ip_addresses': 'blob15',
        'user_agents': 'blob16',
        'referrers': 'blob17',
        'session_ids': 'blob18',
        'user_ids': 'blob19',
        'custom_attributes': 'blob20'
      };

      const blobField = metricFieldMap[metric];
      if (!blobField) {
        console.warn('[AnalyticsEngineService] Unknown metric:', metric);
        return [];
      }

      // Get impression breakdown data first
      const impressionBreakdownQuery = buildBreakdownQuery(testId, blobField, metric, 'impression');
      const impressionResult = await this.executeQuery(impressionBreakdownQuery);

      if (!impressionResult || !impressionResult.data) {
        return [];
      }

      // Extract variant IDs from impression data for conversion query
      const variantIds: string[] = [];
      if (impressionResult.data) {
        impressionResult.data.forEach((row: AnalyticsEngineRow) => {
          const processedRow = handleNullValues(row);
          const variantId = String(processedRow.variant_id || '');
          if (variantId && variantId !== 'unknown' && variantId !== '' && !variantIds.includes(variantId)) {
            variantIds.push(variantId);
          }
        });
      }

      // Get conversion breakdown data using variant IDs
      let conversionResult: AnalyticsEngineResponse | null = null;
      if (variantIds.length > 0) {
        const conversionBreakdownQuery = buildBreakdownQuery(testId, blobField, metric, 'conversion', variantIds);
        conversionResult = await this.executeQuery(conversionBreakdownQuery);
      }

      // Group and aggregate breakdown data manually
      const breakdownGroups: { [key: string]: { impressions: number, conversions: number } } = {};

      // Process impressions
      if (impressionResult.data) {
        impressionResult.data.forEach((row: AnalyticsEngineRow) => {
          const processedRow = handleNullValues(row);
          const groupKey = `${processedRow.variant_id}-${processedRow[`${metric}_value`]}`;
          if (!breakdownGroups[groupKey]) {
            breakdownGroups[groupKey] = { impressions: 0, conversions: 0 };
          }
          breakdownGroups[groupKey].impressions += (parseInt(processedRow.impression_count) || 0) * (parseInt(processedRow._sample_interval) || 1);
        });
      }

      // Process conversions
      if (conversionResult && conversionResult.data) {
        conversionResult.data.forEach((row: AnalyticsEngineRow) => {
          const processedRow = handleNullValues(row);
          const groupKey = `${processedRow.variant_id}-${processedRow[`${metric}_value`]}`;
          if (!breakdownGroups[groupKey]) {
            breakdownGroups[groupKey] = { impressions: 0, conversions: 0 };
          }
          breakdownGroups[groupKey].conversions += (parseInt(processedRow.conversion_count) || 0) * (parseInt(processedRow._sample_interval) || 1);
        });
      }

      const aggregatedResult = Object.entries(breakdownGroups).map(([groupKey, data]) => {
        const [variantId, metricValue] = groupKey.split('-', 2);
        return {
          variant_id: variantId,
          [`${metric}_value`]: metricValue,
          impressions: data.impressions,
          conversions: data.conversions
        };
      });

      console.log('[AnalyticsEngineService] Breakdown result:', aggregatedResult);
      return aggregatedResult;

    } catch (error) {
      console.error('[AnalyticsEngineService] Error getting breakdown data:', error);
      return [];
    }
  }

  /**
   * Get timeline data for a specific test
   */
  async getTimelineData(testId: string, timeframe: string = '24h'): Promise<TimelineData[]> {
    console.log('[AnalyticsEngineService] ===============================');
    console.log('[AnalyticsEngineService] 📊 GETTING TIMELINE DATA');
    console.log('[AnalyticsEngineService] Test ID:', testId);
    console.log('[AnalyticsEngineService] Timeframe:', timeframe);
    console.log('[AnalyticsEngineService] ===============================');

    try {
      // Get all data for this test (entire test period)
      const impressionTimelineQuery = `
        SELECT 
          blob3,
          timestamp,
          _sample_interval,
          double1
        FROM splithub
        WHERE blob2 = '${testId}' 
          AND blob1 = 'impression'
        ORDER BY timestamp, blob3
      `;

      console.log('[AnalyticsEngineService] 🔍 Timeline impression query:', impressionTimelineQuery);

      // First get impression data to find variant IDs
      const impressionResult = await this.executeQuery(impressionTimelineQuery);

      console.log('[AnalyticsEngineService] 📈 Timeline impression result:', {
        success: !!impressionResult,
        dataLength: impressionResult?.data?.length || 0,
        firstRow: impressionResult?.data?.[0] || null,
        error: impressionResult?.error || null
      });

      if (!impressionResult || !impressionResult.data || impressionResult.data.length === 0) {
        console.log('[AnalyticsEngineService] ❌ No impression timeline data found, returning empty array');
        return [];
      }

      // Get all unique variant IDs from impression data
      const allVariantIds = new Set<string>();
      if (impressionResult.data) {
        impressionResult.data.forEach((row: AnalyticsEngineRow) => {
          if (row.blob3) {
            allVariantIds.add(row.blob3);
          }
        });
      }

      console.log('[AnalyticsEngineService] 🔍 Found variant IDs in timeline data:', Array.from(allVariantIds));

      // Now build conversion query with specific variant IDs
      const variantIdsList = Array.from(allVariantIds).map(id => `'${id}'`).join(', ');
      const conversionTimelineQuery = `
        SELECT 
          blob3,
          timestamp,
          _sample_interval,
          double1
        FROM splithub
        WHERE blob1 = 'conversion'
          AND blob3 IN (${variantIdsList})
        ORDER BY timestamp, blob3
      `;

      console.log('[AnalyticsEngineService] 🔍 Timeline conversion query:', conversionTimelineQuery);

      const conversionResult = await this.executeQuery(conversionTimelineQuery);

      console.log('[AnalyticsEngineService] 🎯 Timeline conversion result:', {
        success: !!conversionResult,
        dataLength: conversionResult?.data?.length || 0,
        firstRow: conversionResult?.data?.[0] || null,
        error: conversionResult?.error || null
      });

      // Group data by day and variant
      const dailyGroups: { [key: string]: { impressions: number, conversions: number } } = {};

      // Process impressions
      console.log('[AnalyticsEngineService] 📊 Processing impressions...');
      if (impressionResult.data) {
        impressionResult.data.forEach((row: AnalyticsEngineRow, index: number) => {
          if (index < 5) {
            console.log(`[AnalyticsEngineService] Processing impression row ${index}:`, row);
          }

          try {
            const timestamp = row.timestamp;
            if (!timestamp) return;

            const dayDate = new Date(timestamp);
            dayDate.setHours(0, 0, 0, 0);
            const day = dayDate.toISOString().split('T')[0];
            const groupKey = `${row.blob3}-${day}`;

            if (!dailyGroups[groupKey]) {
              dailyGroups[groupKey] = { impressions: 0, conversions: 0 };
            }

            const impressionCount = parseInt(String(row.double1 || 1)) || 1;
            const sampleInterval = parseInt(String(row._sample_interval || 1)) || 1;
            dailyGroups[groupKey].impressions += impressionCount * sampleInterval;

            if (index < 3) {
              console.log(`[AnalyticsEngineService] ✅ Added ${impressionCount * sampleInterval} impressions to ${groupKey}`);
            }
          } catch (error) {
            console.error(`[AnalyticsEngineService] ❌ Error processing impression row ${index}:`, error, row);
          }
        });
      }

      // Process conversions
      console.log('[AnalyticsEngineService] 🎯 Processing conversions...');
      if (conversionResult && conversionResult.data && conversionResult.data.length > 0) {
        conversionResult.data.forEach((row: AnalyticsEngineRow, index: number) => {
          if (index < 5) {
            console.log(`[AnalyticsEngineService] Processing conversion row ${index}:`, row);
          }

          try {
            const timestamp = row.timestamp;
            if (!timestamp) return;

            const dayDate = new Date(timestamp);
            dayDate.setHours(0, 0, 0, 0);
            const day = dayDate.toISOString().split('T')[0];
            const groupKey = `${row.blob3}-${day}`;

            if (!dailyGroups[groupKey]) {
              dailyGroups[groupKey] = { impressions: 0, conversions: 0 };
            }

            const conversionCount = parseInt(String(row.double1 || 1)) || 1;
            const sampleInterval = parseInt(String(row._sample_interval || 1)) || 1;
            dailyGroups[groupKey].conversions += conversionCount * sampleInterval;

            if (index < 3) {
              console.log(`[AnalyticsEngineService] ✅ Added ${conversionCount * sampleInterval} conversions to ${groupKey}`);
            }
          } catch (error) {
            console.error(`[AnalyticsEngineService] ❌ Error processing conversion row ${index}:`, error, row);
          }
        });
      } else {
        console.log('[AnalyticsEngineService] ℹ️ No conversion timeline data found');
      }

      console.log('[AnalyticsEngineService] 📊 Raw daily groups found:', Object.keys(dailyGroups).length);
      if (Object.keys(dailyGroups).length > 0) {
        console.log('[AnalyticsEngineService] 📊 Raw daily groups sample:', Object.entries(dailyGroups).slice(0, 5));
      }

      // Generate complete timeline with zeros for missing days
      console.log('[AnalyticsEngineService] 🔧 Generating complete timeline with zeros for missing days...');

      // Determine date range from actual data
      let startDate: Date | null = null;
      let endDate: Date | null = null;

      // Find min and max dates from impression data
      if (impressionResult.data && impressionResult.data.length > 0) {
        impressionResult.data.forEach((row: AnalyticsEngineRow) => {
          if (row.timestamp) {
            const date = new Date(row.timestamp);
            if (!startDate || date < startDate) startDate = date;
            if (!endDate || date > endDate) endDate = date;
          }
        });
      }

      // Also check conversion data for date range
      if (conversionResult && conversionResult.data && conversionResult.data.length > 0) {
        conversionResult.data.forEach((row: AnalyticsEngineRow) => {
          if (row.timestamp) {
            const date = new Date(row.timestamp);
            if (!startDate || date < startDate) startDate = date;
            if (!endDate || date > endDate) endDate = date;
          }
        });
      }

      // If no data found, use a default range
      if (!startDate || !endDate) {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(endDate.getDate() - 7); // Show last 7 days as default
      }

      // Ensure we have valid dates at this point
      if (startDate && endDate) {
        // If we only have data for one day, extend the range to show context
        const daysDifference = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

        if (daysDifference < 3) {
          // If data spans less than 3 days, extend the range
          const dataStartDate = new Date(startDate.getTime());
          const dataEndDate = new Date(endDate.getTime());

          // Show 3 days before the first data and 3 days after the last data
          startDate = new Date(dataStartDate.getTime());
          startDate.setDate(dataStartDate.getDate() - 3);

          endDate = new Date(dataEndDate.getTime());
          endDate.setDate(dataEndDate.getDate() + 3);

          console.log('[AnalyticsEngineService] 📅 Extended date range for better visualization:', {
            originalStart: dataStartDate.toISOString().split('T')[0],
            originalEnd: dataEndDate.toISOString().split('T')[0],
            extendedStart: startDate.toISOString().split('T')[0],
            extendedEnd: endDate.toISOString().split('T')[0]
          });
        }
      }

      // Set to start of day for both dates
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      const allDates: string[] = [];
      const currentDate = new Date(startDate);
      while (currentDate <= endDate) {
        allDates.push(currentDate.toISOString().split('T')[0]);
        currentDate.setDate(currentDate.getDate() + 1);
      }

      console.log('[AnalyticsEngineService] 📅 Date range:', {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        totalDays: allDates.length,
        sampleDates: allDates.slice(0, 3)
      });

      console.log('[AnalyticsEngineService] 🎯 Variants to process:', Array.from(allVariantIds));

      // Create complete timeline for all variants and all dates
      const completeTimeline: any[] = [];

      allVariantIds.forEach(variantId => {
        allDates.forEach(day => {
          const groupKey = `${variantId}-${day}`;
          const data = dailyGroups[groupKey] || { impressions: 0, conversions: 0 };
          const ctr = data.impressions > 0 ? data.conversions / data.impressions : 0;

          completeTimeline.push({
            variant_id: variantId,
            day: day,
            impressions: data.impressions,
            conversions: data.conversions,
            ctr: ctr
          });
        });
      });

      console.log('[AnalyticsEngineService] ✅ Complete timeline generated:', {
        totalEntries: completeTimeline.length,
        expectedEntries: allVariantIds.size * allDates.length,
        daysWithData: Object.keys(dailyGroups).length,
        daysWithZeros: completeTimeline.filter(entry => entry.impressions === 0 && entry.conversions === 0).length,
        daysWithImpressions: completeTimeline.filter(entry => entry.impressions > 0).length,
        daysWithConversions: completeTimeline.filter(entry => entry.conversions > 0).length
      });

      // Sort by day and variant
      const sortedTimeline = completeTimeline.sort((a, b) => {
        const dayCompare = a.day.localeCompare(b.day);
        if (dayCompare !== 0) return dayCompare;
        return a.variant_id.localeCompare(b.variant_id);
      });

      console.log('[AnalyticsEngineService] 📊 Final timeline structure:');
      console.log('[AnalyticsEngineService] Total timeline entries:', sortedTimeline.length);
      if (sortedTimeline.length > 0) {
        console.log('[AnalyticsEngineService] First 3 timeline entries:', sortedTimeline.slice(0, 3));
        console.log('[AnalyticsEngineService] Last 3 timeline entries:', sortedTimeline.slice(-3));
      }
      console.log('[AnalyticsEngineService] ===============================');

      return sortedTimeline;

    } catch (error) {
      console.error('[AnalyticsEngineService] ❌ Error getting timeline data:', error);
      return [];
    }
  }

  /**
   * Get basic test metrics for scheduler monitoring
   */
  async getBasicTestMetrics(testId: string): Promise<TestMetrics | null> {
    const query = buildBasicMetricsQuery(testId);

    try {
      const result = await this.executeQuery(query);

      if (result.data && result.data.length > 0) {
        let totalImpressions = 0;
        let totalConversions = 0;

        result.data.forEach((row: AnalyticsEngineRow) => {
          const value = (parseInt(String(row.value || 0)) || 0) * (parseInt(String(row._sample_interval || 1)) || 1);
          if (row.event_type === 'impression') {
            totalImpressions += value;
          } else if (row.event_type === 'conversion') {
            totalConversions += value;
          }
        });

        return {
          total_impressions: totalImpressions,
          total_conversions: totalConversions
        };
      }

      return null;
    } catch (error) {
      console.error(`[AnalyticsEngineService] Error getting basic metrics for test ${testId}:`, error);
      return null;
    }
  }

  /**
   * Get aggregated test data with rate limiting protection
   */
  async getAggregatedTestDataWithRateLimit(testId: string): Promise<AggregatedTestData | null> {
    const maxRetries = 3;
    const baseDelay = 1000; // 1 second

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Add delay for rate limit protection
        if (attempt > 1) {
          const delay = baseDelay * Math.pow(2, attempt - 1);
          console.log(`[AnalyticsEngineService] Rate limit protection: waiting ${delay}ms before attempt ${attempt}`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }

        const result = await this.getAggregatedTestData(testId);

        if (result) {
          console.log(`[AnalyticsEngineService] Successfully retrieved data for test ${testId} on attempt ${attempt}`);
          return result;
        }

      } catch (error) {
        console.error(`[AnalyticsEngineService] Attempt ${attempt} failed for test ${testId}:`, error);

        // Handle rate limit errors
        if (error instanceof Error && error.message && error.message.includes('rate') && attempt < maxRetries) {
          const rateLimitDelay = baseDelay * 5;
          console.log(`[AnalyticsEngineService] Rate limit detected, waiting ${rateLimitDelay}ms`);
          await new Promise(resolve => setTimeout(resolve, rateLimitDelay));
          continue;
        }

        if (attempt === maxRetries) {
          throw error;
        }
      }
    }

    return null;
  }

  /**
   * Log an impression event to Analytics Engine
   */
  async logImpression(data: ImpressionData): Promise<void> {
    return this.eventLogger.logImpression(data);
  }

  /**
   * Log a conversion event to Analytics Engine
   */
  async logConversion(data: ConversionData): Promise<void> {
    return this.eventLogger.logConversion(data);
  }
}
