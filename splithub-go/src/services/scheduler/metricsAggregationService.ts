// src/services/scheduler/metricsAggregationService.ts
import { Env } from '../../types';
import { DatabaseService } from '../databaseService';
import { AnalyticsEngineService } from '../analyticsEngineService';

interface ExistingRecord {
  id: number;
}

/**
 * Service responsible for metrics aggregation and data processing
 */
export class MetricsAggregationService extends DatabaseService {
  private env: Env;
  private analyticsEngineService: AnalyticsEngineService;

  constructor(env: Env) {
    super(env);
    this.env = env;
    this.analyticsEngineService = new AnalyticsEngineService(env);
  }

  /**
   * Check test metrics - lightweight impression/conversion tracking
   */
  async checkTestMetrics(): Promise<number> {
    console.log('[MetricsAggregationService] Checking test metrics...');

    try {
      // Get active tests that need metrics checking
      const activeTests = await this.query<{ test_id: string; website_id: string; spent_impressions: number; status: string; last_aggregated: string | null }>(
        `SELECT test_id, website_id, spent_impressions, status, last_aggregated
         FROM tests 
         WHERE status IN ('active', 'pausing') 
         AND (is_deleted = 0 OR is_deleted IS NULL)`
      );

      if (!activeTests || activeTests.length === 0) {
        console.log('[MetricsAggregationService] No active tests found for metrics checking');
        return 0;
      }

      console.log(`[MetricsAggregationService] Checking metrics for ${activeTests.length} active tests:`,
        activeTests.map(t => `${t.test_id} (${t.status})`));

      // Perform incremental aggregation for each active test
      let aggregatedCount = 0;
      for (const test of activeTests) {
        try {
          await this.performIncrementalAggregation(test.test_id, test.last_aggregated);
          aggregatedCount++;
        } catch (error) {
          console.error(`[MetricsAggregationService] Error in incremental aggregation for test ${test.test_id}:`, error);
        }
      }

      return aggregatedCount;

    } catch (error) {
      console.error('[MetricsAggregationService] Error checking test metrics:', error);
      return 0;
    }
  }

  /**
   * Perform incremental aggregation - only process NEW data since last aggregation
   * This method calculates the difference between current Analytics Engine data and already stored data
   */
  async performIncrementalAggregation(testId: string, lastAggregated: string | null): Promise<void> {
    console.log(`[MetricsAggregationService] Starting incremental aggregation for test: ${testId}, last aggregated: ${lastAggregated}`);

    try {
      // Get current data from Analytics Engine (full data)
      const analyticsData = await this.analyticsEngineService.getAggregatedTestData(testId);
      console.log(`[MetricsAggregationService] Analytics data for test ${testId}:`,
        analyticsData ? `${analyticsData.variant_statistics?.length || 0} variants` : 'null');

      if (analyticsData && analyticsData.variant_statistics && analyticsData.variant_statistics.length > 0) {
        console.log(`[MetricsAggregationService] Processing incremental data for ${analyticsData.variant_statistics.length} variants`);

        // STEP 1: Calculate total NEW impressions for spent_impressions update BEFORE updating anything
        let totalNewImpressions = 0;
        const variantUpdates: any[] = [];

        for (const variant of analyticsData.variant_statistics) {
          // Get currently stored data for this variant
          const storedData = await this.queryFirst<any>(
            `SELECT impressions, conversions FROM aggregated_variant_data 
             WHERE test_id = ? AND variant_id = ?`,
            [testId, variant.variant_id]
          );

          const storedImpressions = storedData?.impressions || 0;
          const storedConversions = storedData?.conversions || 0;

          // Calculate NEW data (difference)
          const newImpressions = Math.max(0, (variant.total_impressions || 0) - storedImpressions);
          const newConversions = Math.max(0, (variant.total_conversions || 0) - storedConversions);

          totalNewImpressions += newImpressions;

          console.log(`[MetricsAggregationService] Variant ${variant.variant_id}: stored=${storedImpressions}/${storedConversions}, current=${variant.total_impressions}/${variant.total_conversions}, new=${newImpressions}/${newConversions}`);

          // Store update info for later
          if (newImpressions > 0 || newConversions > 0) {
            variantUpdates.push({
              variant_id: variant.variant_id,
              newImpressions,
              newConversions
            });
          }
        }

        console.log(`[MetricsAggregationService] Total new impressions to add: ${totalNewImpressions}`);

        // STEP 2: Update spent_impressions based on whether this is a full reset or incremental
        const isFullReset = lastAggregated === null;
        if (isFullReset) {
          const totalAnalyticsImpressions = analyticsData.variant_statistics
            .reduce((sum: number, variant: any) => sum + (variant.total_impressions || 0), 0);

          await this.query(
            `UPDATE tests SET spent_impressions = ? WHERE test_id = ?`,
            [totalAnalyticsImpressions, testId]
          );
          console.log(`[MetricsAggregationService] Full reset: Set spent_impressions to ${totalAnalyticsImpressions} for test: ${testId}`);
        } else if (totalNewImpressions > 0) {
          // Add only NEW impressions to spent_impressions
          await this.query(
            `UPDATE tests SET spent_impressions = spent_impressions + ? WHERE test_id = ?`,
            [totalNewImpressions, testId]
          );
          console.log(`[MetricsAggregationService] Added ${totalNewImpressions} new impressions to spent_impressions for test: ${testId}`);
        } else {
          console.log(`[MetricsAggregationService] No new impressions to add for test: ${testId}`);
        }

        // STEP 3: Now update aggregated_variant_data
        for (const update of variantUpdates) {
          // Insert initial record if it doesn't exist
          await this.query(
            `INSERT OR IGNORE INTO aggregated_variant_data 
            (test_id, variant_id, impressions, conversions, ctr, avg_max_scroll_depth, avg_time_on_page, aggregated_at)
            VALUES (?, ?, 0, 0, 0, 0, 0, ?)`,
            [testId, update.variant_id, new Date().toISOString()]
          );

          // Add only the NEW data to existing totals
          await this.query(
            `UPDATE aggregated_variant_data 
            SET impressions = impressions + ?, 
                conversions = conversions + ?,
                ctr = CASE WHEN (impressions + ?) > 0 THEN 
                  ROUND((conversions + ?) * 100.0 / (impressions + ?), 2) 
                  ELSE 0 END,
                aggregated_at = ?
            WHERE test_id = ? AND variant_id = ?`,
            [
              update.newImpressions,  // Add only NEW impressions
              update.newConversions,  // Add only NEW conversions
              update.newImpressions,  // For CTR calculation
              update.newConversions,  // For CTR calculation
              update.newImpressions,  // For CTR calculation
              new Date().toISOString(),
              testId,
              update.variant_id
            ]
          );
        }

        // Update timeline data incrementally
        if (analyticsData.timeline_data && analyticsData.timeline_data.length > 0) {
          await this.saveTimelineData(testId, analyticsData.timeline_data);
        }

        // Update global test data incrementally  
        await this.saveTestData(testId, analyticsData);

        // Update last_aggregated timestamp
        await this.query(
          `UPDATE tests SET last_aggregated = ? WHERE test_id = ?`,
          [new Date().toISOString(), testId]
        );

        console.log(`[MetricsAggregationService] Incremental aggregation completed for test: ${testId}`);
      } else {
        console.log(`[MetricsAggregationService] No new analytics data found for test: ${testId}`);
      }

    } catch (error) {
      console.error(`[MetricsAggregationService] Error in incremental aggregation for test ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Perform full aggregation when stopping a test to preserve data
   * This method adds any remaining Analytics Engine data to the aggregated storage
   * (ensuring we don't lose data when Analytics Engine retention expires)
   */
  async performFullAggregation(testId: string): Promise<void> {
    console.log(`[MetricsAggregationService] Starting FINAL full aggregation for test: ${testId}`);

    try {
      // Use optimized Analytics Engine method to get complete test data
      const analyticsData = await this.analyticsEngineService.getOptimizedAggregatedTestData(testId, 30);

      if (analyticsData && analyticsData.variant_statistics && analyticsData.variant_statistics.length > 0) {
        console.log(`[MetricsAggregationService] Processing ${analyticsData.variant_statistics.length} variants for final preservation`);

        // For each variant, add any remaining data that wasn't captured by incremental aggregation
        for (const variant of analyticsData.variant_statistics) {
          // Get currently stored data for this variant
          const storedData = await this.queryFirst<any>(
            `SELECT impressions, conversions FROM aggregated_variant_data 
             WHERE test_id = ? AND variant_id = ?`,
            [testId, variant.variant_id]
          );

          const storedImpressions = storedData?.impressions || 0;
          const storedConversions = storedData?.conversions || 0;

          // Calculate any remaining data that needs to be preserved
          const remainingImpressions = Math.max(0, (variant.total_impressions || 0) - storedImpressions);
          const remainingConversions = Math.max(0, (variant.total_conversions || 0) - storedConversions);

          console.log(`[MetricsAggregationService] Final preservation for variant ${variant.variant_id}: stored=${storedImpressions}/${storedConversions}, analytics=${variant.total_impressions}/${variant.total_conversions}, remaining=${remainingImpressions}/${remainingConversions}`);

          if (remainingImpressions > 0 || remainingConversions > 0 || storedImpressions === 0) {
            // Insert initial record if it doesn't exist
            await this.query(
              `INSERT OR IGNORE INTO aggregated_variant_data 
              (test_id, variant_id, impressions, conversions, ctr, avg_max_scroll_depth, avg_time_on_page, aggregated_at)
              VALUES (?, ?, 0, 0, 0, 0, 0, ?)`,
              [testId, variant.variant_id, new Date().toISOString()]
            );

            // Add remaining data to preserve it for long-term storage
            await this.query(
              `UPDATE aggregated_variant_data 
              SET impressions = impressions + ?, 
                  conversions = conversions + ?,
                  ctr = CASE WHEN (impressions + ?) > 0 THEN 
                    ROUND((conversions + ?) * 100.0 / (impressions + ?), 2) 
                    ELSE 0 END,
                  avg_max_scroll_depth = ?, 
                  avg_time_on_page = ?,
                  aggregated_at = ?
              WHERE test_id = ? AND variant_id = ?`,
              [
                remainingImpressions,  // Add remaining impressions
                remainingConversions,  // Add remaining conversions
                remainingImpressions,  // For CTR calculation
                remainingConversions,  // For CTR calculation
                remainingImpressions,  // For CTR calculation
                variant.engagement_metrics?.avg_scroll_depth || 0,
                variant.engagement_metrics?.avg_time_on_page || 0,
                new Date().toISOString(),
                testId,
                variant.variant_id
              ]
            );
          }
        }

        // Save timeline data if available (accumulate with existing data)
        if (analyticsData.timeline_data && analyticsData.timeline_data.length > 0) {
          await this.saveTimelineData(testId, analyticsData.timeline_data);
        }

        // Update global test data
        await this.saveTestData(testId, analyticsData);

        // Calculate and add any remaining impressions to spent_impressions
        const remainingImpressionsTotal = await Promise.all(
          analyticsData.variant_statistics?.map(async (variant: any) => {
            const stored = await this.queryFirst<any>(
              `SELECT impressions FROM aggregated_variant_data WHERE test_id = ? AND variant_id = ?`,
              [testId, variant.variant_id]
            );
            const storedImpressions = stored?.impressions || 0;
            return Math.max(0, (variant.total_impressions || 0) - storedImpressions +
              Math.max(0, (variant.total_impressions || 0) - storedImpressions)); // Remaining from this final aggregation
          }) || []
        ).then(remaining => remaining.reduce((sum, count) => sum + count, 0));

        // Update last_aggregated timestamp
        await this.query(
          `UPDATE tests SET last_aggregated = ? WHERE test_id = ?`,
          [new Date().toISOString(), testId]
        );

        console.log(`[MetricsAggregationService] FINAL aggregation completed for test: ${testId} - REPLACED data with fresh Analytics Engine data`);
        console.log(`[MetricsAggregationService] Final metrics: ${analyticsData.variant_statistics.map(v =>
          `${v.variant_id}: ${v.total_impressions} impressions, ${v.total_conversions} conversions`
        ).join(', ')}`);
      } else {
        console.log(`[MetricsAggregationService] No analytics data found for test: ${testId}`);
      }

    } catch (error) {
      console.error(`[MetricsAggregationService] Error in final aggregation for test ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Save aggregated data to D1 for long-term storage
   */
  async saveAggregatedData(testId: string, analyticsData: any): Promise<void> {
    try {
      const now = new Date().toISOString();

      for (const variant of analyticsData.variant_statistics) {
        // Calculate additional metrics
        const totalSessions = variant.total_impressions || 0;
        const bounceRate = this.calculateBounceRate(variant);
        const sessionQualityScore = this.calculateSessionQualityScore(variant);
        const statisticalSignificance = this.calculateStatisticalSignificance(variant, analyticsData);

        // Check if we already have data for this variant today
        const existing = await this.queryFirst<ExistingRecord>(
          `SELECT id FROM aggregated_variant_data 
           WHERE test_id = ? AND variant_id = ? AND DATE(aggregated_at) = DATE(?)`,
          [testId, variant.variant_id, now]
        );

        if (existing) {
          // Update existing record with all enhanced fields
          await this.updateExistingAggregatedRecord(existing.id, variant, bounceRate, sessionQualityScore, statisticalSignificance, now);
        } else {
          // Insert new record with all enhanced fields
          await this.insertNewAggregatedRecord(testId, variant, bounceRate, sessionQualityScore, statisticalSignificance, now);
        }
      }

    } catch (error) {
      console.error(`[MetricsAggregationService] Error saving aggregated data for test ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Calculate bounce rate (percentage of sessions with less than 5 seconds)
   */
  private calculateBounceRate(variant: any): number {
    try {
      const totalSessions = variant.total_impressions || 0;
      const shortSessions = variant.engagement_metrics?.sessions_under_5s || 0;

      if (totalSessions === 0) return 0;
      return Math.round((shortSessions / totalSessions) * 100);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Calculate session quality score (composite metric)
   */
  private calculateSessionQualityScore(variant: any): number {
    try {
      const engagementScore = variant.engagement_metrics?.avg_engagement_score || 0;
      const timeOnPage = variant.engagement_metrics?.avg_time_on_page || 0;
      const scrollDepth = variant.engagement_metrics?.avg_scroll_depth || 0;
      const clickCount = variant.engagement_metrics?.avg_click_count || 0;

      // Weighted composite score (0-100)
      let qualityScore = 0;
      qualityScore += Math.min(engagementScore / 100, 1) * 40; // 40% weight for engagement
      qualityScore += Math.min(timeOnPage / 300000, 1) * 30; // 30% weight for time (5+ minutes)
      qualityScore += Math.min(scrollDepth / 100, 1) * 20; // 20% weight for scroll depth
      qualityScore += Math.min(clickCount / 10, 1) * 10; // 10% weight for interactions

      return Math.round(qualityScore);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Calculate statistical significance for A/B test
   */
  private calculateStatisticalSignificance(variant: any, analyticsData: any): number {
    try {
      // Simple Z-test for conversion rate difference
      const variants = analyticsData.variant_statistics;
      if (variants.length < 2) return 0;

      // Find control variant (usually first one) and current variant
      const control = variants[0];
      const current = variant;

      if (current === control) return 0; // Control has no significance against itself

      const controlRate = (control.total_conversions || 0) / (control.total_impressions || 1);
      const currentRate = (current.total_conversions || 0) / (current.total_impressions || 1);
      const controlN = control.total_impressions || 0;
      const currentN = current.total_impressions || 0;

      if (controlN < 30 || currentN < 30) return 0; // Need minimum sample size

      // Calculate pooled standard error
      const pooledRate = ((control.total_conversions || 0) + (current.total_conversions || 0)) / (controlN + currentN);
      const standardError = Math.sqrt(pooledRate * (1 - pooledRate) * (1 / controlN + 1 / currentN));

      if (standardError === 0) return 0;

      // Calculate Z-score
      const zScore = Math.abs(currentRate - controlRate) / standardError;

      // Convert to confidence level (approximate)
      if (zScore >= 2.58) return 99; // 99% confidence
      if (zScore >= 1.96) return 95; // 95% confidence
      if (zScore >= 1.65) return 90; // 90% confidence
      if (zScore >= 1.28) return 80; // 80% confidence

      return Math.round((1 - Math.exp(-zScore * zScore / 2)) * 100);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Update existing aggregated record
   */
  private async updateExistingAggregatedRecord(
    recordId: number,
    variant: any,
    bounceRate: number,
    sessionQualityScore: number,
    statisticalSignificance: number,
    now: string
  ): Promise<void> {
    await this.query(
      `UPDATE aggregated_variant_data SET 
       impressions = ?, conversions = ?, ctr = ?,
       avg_max_scroll_depth = ?, avg_time_on_page = ?,
       avg_engagement_score = ?, avg_click_count = ?, avg_focus_events = ?, avg_page_views = ?,
       avg_mouse_movements = ?, avg_key_strokes = ?, avg_page_load_time = ?,
       scroll_25_percent = ?, scroll_50_percent = ?, scroll_75_percent = ?, scroll_100_percent = ?,
       session_1_min = ?, session_5_min = ?, session_10_min = ?, session_20_min = ?,
       avg_button_clicks = ?, avg_link_clicks = ?, avg_input_interactions = ?, avg_form_interactions = ?,
       regions_data = ?, continents_data = ?, timezones_data = ?,
       avg_viewport_width = ?, avg_viewport_height = ?, bounce_rate = ?, return_visitor_rate = ?,
       avg_page_load_time_ms = ?, performance_scores = ?,
       conversion_funnel_data = ?, avg_time_to_convert_seconds = ?,
       conversions_by_time_of_day = ?, conversions_by_day_of_week = ?,
       user_journey_data = ?, exit_pages_data = ?, entry_pages_data = ?,
       statistical_significance = ?, sample_size = ?, confidence_interval = ?, p_value = ?,
       traffic_sources_data = ?, campaign_performance = ?, referrer_data = ?, social_media_data = ?,
       device_models_data = ?, screen_resolutions_data = ?, browser_versions_data = ?, operating_system_versions = ?,
       session_quality_score = ?, content_interaction_rate = ?, average_session_depth = ?,
       micro_conversions_data = ?, conversion_value_data = ?, customer_lifetime_value = ?,
       error_rates_data = ?, page_speed_metrics = ?, accessibility_scores = ?,
       cohort_analysis_data = ?, retention_rates = ?,
       last_update_timestamp = ?, data_freshness_score = ?, aggregation_notes = ?,
       aggregated_at = ?
       WHERE id = ?`,
      [
        variant.total_impressions || 0,
        variant.total_conversions || 0,
        variant.conversion_rate?.toString() || '0',
        variant.engagement_metrics?.avg_scroll_depth?.toString() || '0',
        variant.engagement_metrics?.avg_time_on_page?.toString() || '0',
        variant.engagement_metrics?.avg_engagement_score?.toString() || '0',
        variant.engagement_metrics?.avg_click_count?.toString() || '0',
        variant.engagement_metrics?.avg_focus_events?.toString() || '0',
        variant.engagement_metrics?.avg_page_views?.toString() || '0',
        variant.engagement_metrics?.avg_mouse_movements?.toString() || '0',
        variant.engagement_metrics?.avg_key_strokes?.toString() || '0',
        variant.engagement_metrics?.avg_page_load_time?.toString() || '0',
        variant.engagement_metrics?.scroll_25_percent?.toString() || '0',
        variant.engagement_metrics?.scroll_50_percent?.toString() || '0',
        variant.engagement_metrics?.scroll_75_percent?.toString() || '0',
        variant.engagement_metrics?.scroll_100_percent?.toString() || '0',
        variant.engagement_metrics?.session_1_min?.toString() || '0',
        variant.engagement_metrics?.session_5_min?.toString() || '0',
        variant.engagement_metrics?.session_10_min?.toString() || '0',
        variant.engagement_metrics?.session_20_min?.toString() || '0',
        variant.conversion_metrics?.element_interactions?.button_clicks?.toString() || '0',
        variant.conversion_metrics?.element_interactions?.link_clicks?.toString() || '0',
        variant.conversion_metrics?.element_interactions?.input_interactions?.toString() || '0',
        variant.conversion_metrics?.element_interactions?.form_interactions?.toString() || '0',
        JSON.stringify(variant.geographic_data?.regions || {}),
        JSON.stringify(variant.geographic_data?.continents || {}),
        JSON.stringify(variant.geographic_data?.timezones || {}),
        variant.device_metrics?.avg_viewport_width?.toString() || '0',
        variant.device_metrics?.avg_viewport_height?.toString() || '0',
        bounceRate.toString(),
        variant.user_metrics?.return_visitor_rate?.toString() || '0',
        variant.performance_metrics?.avg_page_load_time_ms?.toString() || '0',
        JSON.stringify(variant.performance_metrics?.scores || {}),
        JSON.stringify(variant.conversion_funnel || {}),
        variant.conversion_metrics?.avg_time_to_convert?.toString() || '0',
        JSON.stringify(variant.conversion_metrics?.by_time_of_day || {}),
        JSON.stringify(variant.conversion_metrics?.by_day_of_week || {}),
        JSON.stringify(variant.user_journey || {}),
        JSON.stringify(variant.exit_pages || {}),
        JSON.stringify(variant.entry_pages || {}),
        statisticalSignificance.toString(),
        variant.total_impressions || 0,
        JSON.stringify(variant.ab_test_metrics?.confidence_interval || {}),
        variant.ab_test_metrics?.p_value?.toString() || '1.0',
        JSON.stringify(variant.traffic_sources || {}),
        JSON.stringify(variant.campaign_data || {}),
        JSON.stringify(variant.referrers || {}),
        JSON.stringify(variant.social_media || {}),
        JSON.stringify(variant.device_models || {}),
        JSON.stringify(variant.screen_resolutions || {}),
        JSON.stringify(variant.browser_versions || {}),
        JSON.stringify(variant.os_versions || {}),
        sessionQualityScore.toString(),
        variant.engagement_metrics?.content_interaction_rate?.toString() || '0',
        variant.engagement_metrics?.avg_session_depth?.toString() || '0',
        JSON.stringify(variant.micro_conversions || {}),
        JSON.stringify(variant.conversion_value || {}),
        JSON.stringify(variant.lifetime_value || {}),
        JSON.stringify(variant.error_rates || {}),
        JSON.stringify(variant.page_speed || {}),
        JSON.stringify(variant.accessibility || {}),
        JSON.stringify(variant.cohort_data || {}),
        JSON.stringify(variant.retention_data || {}),
        now,
        '100', // data_freshness_score
        `Aggregated from Analytics Engine at ${now}`,
        now,
        recordId
      ]
    );
  }

  /**
   * Insert new aggregated record
   */
  private async insertNewAggregatedRecord(
    testId: string,
    variant: any,
    bounceRate: number,
    sessionQualityScore: number,
    statisticalSignificance: number,
    now: string
  ): Promise<void> {
    // Check if record exists
    const existingRecord = await this.queryFirst<{ id: number }>(
      `SELECT id FROM aggregated_variant_data WHERE test_id = ? AND variant_id = ?`,
      [testId, variant.variant_id]
    );

    if (existingRecord) {
      // Update existing record
      await this.query(
        `UPDATE aggregated_variant_data SET 
         impressions = ?, conversions = ?, ctr = ?,
         avg_max_scroll_depth = ?, avg_time_on_page = ?,
         avg_engagement_score = ?, avg_click_count = ?, avg_focus_events = ?, avg_page_views = ?,
         avg_mouse_movements = ?, avg_key_strokes = ?, avg_page_load_time = ?,
         scroll_25_percent = ?, scroll_50_percent = ?, scroll_75_percent = ?, scroll_100_percent = ?,
         session_1_min = ?, session_5_min = ?, session_10_min = ?, session_20_min = ?,
         avg_button_clicks = ?, avg_link_clicks = ?, avg_input_interactions = ?, avg_form_interactions = ?,
         regions_data = ?, continents_data = ?, timezones_data = ?,
         avg_viewport_width = ?, avg_viewport_height = ?, bounce_rate = ?, return_visitor_rate = ?,
         avg_page_load_time_ms = ?, performance_scores = ?,
         conversion_funnel_data = ?, avg_time_to_convert_seconds = ?,
         conversions_by_time_of_day = ?, conversions_by_day_of_week = ?,
         user_journey_data = ?, exit_pages_data = ?, entry_pages_data = ?,
         statistical_significance = ?, sample_size = ?, confidence_interval = ?, p_value = ?,
         traffic_sources_data = ?, campaign_performance = ?, referrer_data = ?, social_media_data = ?,
         device_models_data = ?, screen_resolutions_data = ?, browser_versions_data = ?, operating_system_versions = ?,
         session_quality_score = ?, content_interaction_rate = ?, average_session_depth = ?,
         micro_conversions_data = ?, conversion_value_data = ?, customer_lifetime_value = ?,
         error_rates_data = ?, page_speed_metrics = ?, accessibility_scores = ?,
         cohort_analysis_data = ?, retention_rates = ?,
         countries = ?, cities = ?, devices = ?, os = ?, browsers = ?, utm_sources = ?, utm_mediums = ?, utm_campaigns = ?,
         last_update_timestamp = ?, data_freshness_score = ?, aggregation_notes = ?,
         aggregated_at = ?
         WHERE id = ?`,
        [
          variant.total_impressions || 0,
          variant.total_conversions || 0,
          variant.conversion_rate?.toString() || '0',
          variant.engagement_metrics?.avg_scroll_depth?.toString() || '0',
          variant.engagement_metrics?.avg_time_on_page?.toString() || '0',
          variant.engagement_metrics?.avg_engagement_score?.toString() || '0',
          variant.engagement_metrics?.avg_click_count?.toString() || '0',
          variant.engagement_metrics?.avg_focus_events?.toString() || '0',
          variant.engagement_metrics?.avg_page_views?.toString() || '0',
          variant.engagement_metrics?.avg_mouse_movements?.toString() || '0',
          variant.engagement_metrics?.avg_key_strokes?.toString() || '0',
          variant.engagement_metrics?.avg_page_load_time?.toString() || '0',
          variant.engagement_metrics?.scroll_25_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_50_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_75_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_100_percent?.toString() || '0',
          variant.engagement_metrics?.session_1_min?.toString() || '0',
          variant.engagement_metrics?.session_5_min?.toString() || '0',
          variant.engagement_metrics?.session_10_min?.toString() || '0',
          variant.engagement_metrics?.session_20_min?.toString() || '0',
          variant.engagement_metrics?.avg_button_clicks?.toString() || '0',
          variant.engagement_metrics?.avg_link_clicks?.toString() || '0',
          variant.engagement_metrics?.avg_input_interactions?.toString() || '0',
          variant.engagement_metrics?.avg_form_interactions?.toString() || '0',
          JSON.stringify(variant.geographic_data?.regions || []),
          JSON.stringify(variant.geographic_data?.continents || []),
          JSON.stringify(variant.temporal_data?.timezones || []),
          variant.device_metrics?.avg_viewport_width?.toString() || '0',
          variant.device_metrics?.avg_viewport_height?.toString() || '0',
          bounceRate.toString(),
          variant.user_behavior?.return_visitor_rate?.toString() || '0',
          variant.performance_metrics?.avg_page_load_time_ms?.toString() || '0',
          JSON.stringify(variant.performance_metrics?.performance_scores || {}),
          JSON.stringify(variant.conversion_analytics?.conversion_funnel_data || []),
          variant.conversion_analytics?.avg_time_to_convert_seconds?.toString() || '0',
          JSON.stringify(variant.conversion_analytics?.conversions_by_time_of_day || {}),
          JSON.stringify(variant.conversion_analytics?.conversions_by_day_of_week || {}),
          JSON.stringify(variant.user_behavior?.user_journey_data || []),
          JSON.stringify(variant.user_behavior?.exit_pages_data || []),
          JSON.stringify(variant.user_behavior?.entry_pages_data || []),
          statisticalSignificance.toString(),
          variant.statistical_data?.sample_size?.toString() || '0',
          variant.statistical_data?.confidence_interval?.toString() || '0',
          variant.statistical_data?.p_value?.toString() || '0',
          JSON.stringify(variant.traffic_analytics?.traffic_sources_data || []),
          JSON.stringify(variant.traffic_analytics?.campaign_performance || {}),
          JSON.stringify(variant.traffic_analytics?.referrer_data || []),
          JSON.stringify(variant.traffic_analytics?.social_media_data || []),
          JSON.stringify(variant.device_metrics?.device_models_data || []),
          JSON.stringify(variant.device_metrics?.screen_resolutions_data || []),
          JSON.stringify(variant.device_metrics?.browser_versions_data || []),
          JSON.stringify(variant.device_metrics?.operating_system_versions || []),
          sessionQualityScore.toString(),
          variant.engagement_metrics?.content_interaction_rate?.toString() || '0',
          variant.engagement_metrics?.average_session_depth?.toString() || '0',
          JSON.stringify(variant.conversion_analytics?.micro_conversions_data || []),
          JSON.stringify(variant.conversion_analytics?.conversion_value_data || {}),
          variant.conversion_analytics?.customer_lifetime_value?.toString() || '0',
          JSON.stringify(variant.performance_metrics?.error_rates_data || {}),
          JSON.stringify(variant.performance_metrics?.page_speed_metrics || {}),
          JSON.stringify(variant.performance_metrics?.accessibility_scores || {}),
          JSON.stringify(variant.user_behavior?.cohort_analysis_data || []),
          JSON.stringify(variant.user_behavior?.retention_rates || {}),
          JSON.stringify(variant.demographic_data?.countries || []),
          JSON.stringify(variant.demographic_data?.cities || []),
          JSON.stringify(variant.demographic_data?.devices || []),
          JSON.stringify(variant.demographic_data?.os || []),
          JSON.stringify(variant.demographic_data?.browsers || []),
          JSON.stringify(variant.traffic_analytics?.utm_sources || []),
          JSON.stringify(variant.traffic_analytics?.utm_mediums || []),
          JSON.stringify(variant.traffic_analytics?.utm_campaigns || []),
          now,
          variant.data_quality?.data_freshness_score?.toString() || '1.0',
          variant.data_quality?.aggregation_notes || '',
          now,
          existingRecord.id
        ]
      );
    } else {
      // Insert new record
      await this.query(
        `INSERT INTO aggregated_variant_data (
        test_id, variant_id, impressions, conversions, ctr,
        avg_max_scroll_depth, avg_time_on_page,
        avg_engagement_score, avg_click_count, avg_focus_events, avg_page_views,
        avg_mouse_movements, avg_key_strokes, avg_page_load_time,
        scroll_25_percent, scroll_50_percent, scroll_75_percent, scroll_100_percent,
        session_1_min, session_5_min, session_10_min, session_20_min,
        avg_button_clicks, avg_link_clicks, avg_input_interactions, avg_form_interactions,
        regions_data, continents_data, timezones_data,
        avg_viewport_width, avg_viewport_height, bounce_rate, return_visitor_rate,
        avg_page_load_time_ms, performance_scores,
        conversion_funnel_data, avg_time_to_convert_seconds,
        conversions_by_time_of_day, conversions_by_day_of_week,
        user_journey_data, exit_pages_data, entry_pages_data,
        statistical_significance, sample_size, confidence_interval, p_value,
        traffic_sources_data, campaign_performance, referrer_data, social_media_data,
        device_models_data, screen_resolutions_data, browser_versions_data, operating_system_versions,
        session_quality_score, content_interaction_rate, average_session_depth,
        micro_conversions_data, conversion_value_data, customer_lifetime_value,
        error_rates_data, page_speed_metrics, accessibility_scores,
        cohort_analysis_data, retention_rates,
        countries, cities, devices, os, browsers, utm_sources, utm_mediums, utm_campaigns,
        last_update_timestamp, data_freshness_score, aggregation_notes,
        aggregated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          testId,
          variant.variant_id,
          variant.total_impressions || 0,
          variant.total_conversions || 0,
          variant.conversion_rate?.toString() || '0',
          variant.engagement_metrics?.avg_scroll_depth?.toString() || '0',
          variant.engagement_metrics?.avg_time_on_page?.toString() || '0',
          variant.engagement_metrics?.avg_engagement_score?.toString() || '0',
          variant.engagement_metrics?.avg_click_count?.toString() || '0',
          variant.engagement_metrics?.avg_focus_events?.toString() || '0',
          variant.engagement_metrics?.avg_page_views?.toString() || '0',
          variant.engagement_metrics?.avg_mouse_movements?.toString() || '0',
          variant.engagement_metrics?.avg_key_strokes?.toString() || '0',
          variant.engagement_metrics?.avg_page_load_time?.toString() || '0',
          variant.engagement_metrics?.scroll_25_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_50_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_75_percent?.toString() || '0',
          variant.engagement_metrics?.scroll_100_percent?.toString() || '0',
          variant.engagement_metrics?.session_1_min?.toString() || '0',
          variant.engagement_metrics?.session_5_min?.toString() || '0',
          variant.engagement_metrics?.session_10_min?.toString() || '0',
          variant.engagement_metrics?.session_20_min?.toString() || '0',
          variant.conversion_metrics?.element_interactions?.button_clicks?.toString() || '0',
          variant.conversion_metrics?.element_interactions?.link_clicks?.toString() || '0',
          variant.conversion_metrics?.element_interactions?.input_interactions?.toString() || '0',
          variant.conversion_metrics?.element_interactions?.form_interactions?.toString() || '0',
          JSON.stringify(variant.geographic_data?.regions || {}),
          JSON.stringify(variant.geographic_data?.continents || {}),
          JSON.stringify(variant.geographic_data?.timezones || {}),
          variant.device_metrics?.avg_viewport_width?.toString() || '0',
          variant.device_metrics?.avg_viewport_height?.toString() || '0',
          bounceRate.toString(),
          variant.user_metrics?.return_visitor_rate?.toString() || '0',
          variant.performance_metrics?.avg_page_load_time_ms?.toString() || '0',
          JSON.stringify(variant.performance_metrics?.scores || {}),
          JSON.stringify(variant.conversion_funnel || {}),
          variant.conversion_metrics?.avg_time_to_convert?.toString() || '0',
          JSON.stringify(variant.conversion_metrics?.by_time_of_day || {}),
          JSON.stringify(variant.conversion_metrics?.by_day_of_week || {}),
          JSON.stringify(variant.user_journey || {}),
          JSON.stringify(variant.exit_pages || {}),
          JSON.stringify(variant.entry_pages || {}),
          statisticalSignificance.toString(),
          variant.total_impressions || 0,
          JSON.stringify(variant.ab_test_metrics?.confidence_interval || {}),
          variant.ab_test_metrics?.p_value?.toString() || '1.0',
          JSON.stringify(variant.traffic_sources || {}),
          JSON.stringify(variant.campaign_data || {}),
          JSON.stringify(variant.referrers || {}),
          JSON.stringify(variant.social_media || {}),
          JSON.stringify(variant.device_models || {}),
          JSON.stringify(variant.screen_resolutions || {}),
          JSON.stringify(variant.browser_versions || {}),
          JSON.stringify(variant.os_versions || {}),
          sessionQualityScore.toString(),
          variant.engagement_metrics?.content_interaction_rate?.toString() || '0',
          variant.engagement_metrics?.avg_session_depth?.toString() || '0',
          JSON.stringify(variant.micro_conversions || {}),
          JSON.stringify(variant.conversion_value || {}),
          JSON.stringify(variant.lifetime_value || {}),
          JSON.stringify(variant.error_rates || {}),
          JSON.stringify(variant.page_speed || {}),
          JSON.stringify(variant.accessibility || {}),
          JSON.stringify(variant.cohort_data || {}),
          JSON.stringify(variant.retention_data || {}),
          JSON.stringify(variant.countries || {}),
          JSON.stringify(variant.cities || {}),
          JSON.stringify(variant.devices || {}),
          JSON.stringify(variant.os || {}),
          JSON.stringify(variant.browsers || {}),
          JSON.stringify(variant.utm_sources || {}),
          JSON.stringify(variant.utm_mediums || {}),
          JSON.stringify(variant.utm_campaigns || {}),
          now,
          '100', // data_freshness_score
          `Aggregated from Analytics Engine at ${now}`,
          now
        ]
      );
    }
  }

  /**
   * Save timeline data to aggregated_timeline_data table
   */
  private async saveTimelineData(testId: string, timelineData: any[]): Promise<void> {
    try {
      for (const timelineEntry of timelineData) {
        // Insert or update timeline data for each day/variant combination
        await this.query(
          `INSERT OR REPLACE INTO aggregated_timeline_data 
          (test_id, variant_id, day, impressions, conversions, ctr)
          VALUES (?, ?, ?, ?, ?, ?)`,
          [
            testId,
            timelineEntry.variant_id,
            timelineEntry.day,
            timelineEntry.impressions || 0,
            timelineEntry.conversions || 0,
            timelineEntry.ctr || 0
          ]
        );
      }
      console.log(`[MetricsAggregationService] Saved ${timelineData.length} timeline entries for test: ${testId}`);
    } catch (error) {
      console.error(`[MetricsAggregationService] Error saving timeline data for test ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Save global test data to aggregated_test_data table
   */
  private async saveTestData(testId: string, analyticsData: any): Promise<void> {
    try {
      // Calculate global metrics from all variants
      let globalImpressions = 0;
      let globalConversions = 0;
      let avgScrollDepth = 0;
      let avgTimeOnPage = 0;
      let avgTimeSinceImpression = 0;

      if (analyticsData.variant_statistics && analyticsData.variant_statistics.length > 0) {
        const variants = analyticsData.variant_statistics;

        // Sum up impressions and conversions
        globalImpressions = variants.reduce((sum: number, v: any) => sum + (v.total_impressions || 0), 0);
        globalConversions = variants.reduce((sum: number, v: any) => sum + (v.total_conversions || 0), 0);

        // Calculate weighted averages
        if (globalImpressions > 0) {
          avgScrollDepth = variants.reduce((sum: number, v: any) => {
            const impressions = v.total_impressions || 0;
            const scrollDepth = v.engagement_metrics?.avg_scroll_depth || 0;
            return sum + (scrollDepth * impressions);
          }, 0) / globalImpressions;

          avgTimeOnPage = variants.reduce((sum: number, v: any) => {
            const impressions = v.total_impressions || 0;
            const timeOnPage = v.engagement_metrics?.avg_time_on_page || 0;
            return sum + (timeOnPage * impressions);
          }, 0) / globalImpressions;

          avgTimeSinceImpression = variants.reduce((sum: number, v: any) => {
            const impressions = v.total_impressions || 0;
            const timeSince = v.engagement_metrics?.avg_time_since_impression || 0;
            return sum + (timeSince * impressions);
          }, 0) / globalImpressions;
        }
      }

      // Insert or update global test data
      await this.query(
        `INSERT OR REPLACE INTO aggregated_test_data 
        (test_id, aggregated_at, global_impressions, global_conversions, 
         global_avg_max_scroll_depth, global_avg_time_on_page, global_avg_time_since_impression)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          testId,
          new Date().toISOString(),
          globalImpressions,
          globalConversions,
          Math.round(avgScrollDepth * 100) / 100, // Round to 2 decimal places
          Math.round(avgTimeOnPage * 100) / 100,
          Math.round(avgTimeSinceImpression * 100) / 100
        ]
      );

      console.log(`[MetricsAggregationService] Saved global test data for test: ${testId} (${globalImpressions} impressions, ${globalConversions} conversions)`);
    } catch (error) {
      console.error(`[MetricsAggregationService] Error saving test data for test ${testId}:`, error);
      throw error;
    }
  }
}
