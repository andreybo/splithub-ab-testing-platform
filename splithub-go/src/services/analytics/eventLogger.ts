// src/services/analytics/eventLogger.ts

import { Env } from '../../types';
import { AnalyticsDataPoint, ImpressionData, ConversionData } from './types';
import { roundToNearestInterval } from './dataUtils';

/**
 * Event logging service for Analytics Engine
 */
export class AnalyticsEventLogger {
  private env: Env;

  constructor(env: Env) {
    this.env = env;
  }

  /**
   * Log an impression event to Analytics Engine
   */
  async logImpression(data: ImpressionData): Promise<void> {
    try {
      if (!this.env.ANALYTICS_ENGINE) {
        console.warn('[AnalyticsEventLogger] ❌ Analytics Engine not available - ANALYTICS_ENGINE binding missing');
        console.warn('[AnalyticsEventLogger] This means impressions will NOT be recorded for analytics!');
        return;
      }

      console.log('[AnalyticsEventLogger] ===============================');
      console.log('[AnalyticsEventLogger] 📊 Logging impression to Analytics Engine');
      console.log('[AnalyticsEventLogger] Test ID:', data.test_id);
      console.log('[AnalyticsEventLogger] Variant ID:', data.variant_id);
      console.log('[AnalyticsEventLogger] User Data Summary:', {
        country: data.country,
        device: data.device,
        browser: data.browser,
        utm_source: data.utm_source,
        utm_medium: data.utm_medium
      });

      // Write impression data to Analytics Engine
      const dataPoint: AnalyticsDataPoint = {
        blobs: [
          'impression',                           // event_type
          data.test_id || '',                    // test_id
          data.variant_id || '',                 // variant_id
          data.country || 'Unknown',             // country
          data.device || 'Unknown',              // device
          data.os || 'Unknown',                  // os
          data.browser || 'Unknown',             // browser
          data.utm_source || '',                 // utm_source
          data.utm_medium || '',                 // utm_medium
          data.utm_campaign || '',               // utm_campaign
          data.city || 'Unknown',                // city
          data.utm_term || '',                   // utm_term
          data.utm_content || '',                // utm_content
          data.language || 'Unknown',            // language
          data.ip_address || 'Unknown',          // ip_address
          data.user_agent || '',                 // user_agent
          data.referrer || '',                   // referrer
          data.session_id || '',                 // session_id
          data.user_id || '',                    // user_id
          data.custom_attribute || ''            // custom_attribute
        ],
        doubles: [
          1,                                     // impression count
          data.engagement_score || 0,            // engagement_score
          data.time_on_page || 0,                // time_on_page
          data.scroll_depth || 0,                // scroll_depth
          roundToNearestInterval(),              // rounded timestamp for time-series optimization
          0, 0, 0, 0, 0,                        // Additional metrics (6-10)
          0, 0, 0, 0, 0,                        // Additional metrics (11-15)
          0, 0, 0, 0, 0                         // Additional metrics (16-20)
        ],
        indexes: [data.test_id || 'unknown']     // Use test_id for optimal sampling
      };

      console.log('[AnalyticsEventLogger] Data point structure:', {
        blobs_count: dataPoint.blobs.length,
        doubles_count: dataPoint.doubles.length,
        indexes_count: dataPoint.indexes.length,
        event_type: dataPoint.blobs[0],
        test_id: dataPoint.blobs[1],
        variant_id: dataPoint.blobs[2],
        impression_count: dataPoint.doubles[0]
      });

      this.env.ANALYTICS_ENGINE.writeDataPoint(dataPoint);

      console.log('[AnalyticsEventLogger] ✅ Impression logged successfully to Analytics Engine');
      console.log('[AnalyticsEventLogger] ===============================');
    } catch (error) {
      console.error('[AnalyticsEventLogger] ❌ ERROR logging impression to Analytics Engine:', error);
      console.error('[AnalyticsEventLogger] Data that failed to log:', data);
      console.error('[AnalyticsEventLogger] ===============================');
      // Don't throw error to prevent blocking the impression endpoint
    }
  }

  /**
   * Log a conversion event to Analytics Engine
   */
  async logConversion(data: ConversionData): Promise<void> {
    try {
      if (!this.env.ANALYTICS_ENGINE) {
        console.warn('[AnalyticsEventLogger] ❌ Analytics Engine not available - ANALYTICS_ENGINE binding missing');
        console.warn('[AnalyticsEventLogger] This means conversions will NOT be recorded for analytics!');
        return;
      }

      console.log('[AnalyticsEventLogger] ===============================');
      console.log('[AnalyticsEventLogger] 🎯 Logging conversion to Analytics Engine');
      console.log('[AnalyticsEventLogger] Test ID:', data.test_id);
      console.log('[AnalyticsEventLogger] Variant ID:', data.variant_id);
      console.log('[AnalyticsEventLogger] Conversion Metrics:', {
        engagement_score: data.engagement_score,
        time_on_page: data.time_on_page,
        scroll_depth: data.scroll_depth,
        time_to_convert: data.time_to_convert
      });

      // Write conversion data to Analytics Engine
      const dataPoint: AnalyticsDataPoint = {
        blobs: [
          'conversion',                          // event_type
          data.test_id || '',                   // test_id
          data.variant_id || '',                // variant_id
          data.country || 'Unknown',            // country
          data.device || 'Unknown',             // device
          data.os || 'Unknown',                 // os
          data.browser || 'Unknown',            // browser
          data.utm_source || '',                // utm_source
          data.utm_medium || '',                // utm_medium
          data.utm_campaign || '',              // utm_campaign
          data.city || 'Unknown',               // city
          data.utm_term || '',                  // utm_term
          data.utm_content || '',               // utm_content
          data.language || 'Unknown',           // language
          data.ip_address || 'Unknown',         // ip_address
          data.user_agent || '',                // user_agent
          data.referrer || '',                  // referrer
          data.session_id || '',                // session_id
          data.user_id || '',                   // user_id
          data.custom_attribute || ''           // custom_attribute
        ],
        doubles: [
          1,                                    // conversion count
          data.engagement_score || 0,           // engagement_score
          data.time_on_page || 0,               // time_on_page
          data.scroll_depth || 0,               // scroll_depth
          data.time_to_convert || 0,            // time_to_convert
          0,                                    // click_count
          0,                                    // focus_events
          0,                                    // mouse_movements
          0,                                    // key_strokes
          0,                                    // page_load_time
          0,                                    // viewport_width
          0,                                    // viewport_height
          0,                                    // session_duration
          0,                                    // bounce_rate
          0,                                    // page_views
          data.conversion_value || 0,           // conversion_value
          data.revenue || 0,                    // revenue
          0,                                    // cost_per_click
          0,                                    // lifetime_value
          0                                     // custom_metric
        ],
        indexes: [data.test_id || 'unknown']     // Use test_id for optimal sampling
      };

      console.log('[AnalyticsEventLogger] Data point structure:', {
        blobs_count: dataPoint.blobs.length,
        doubles_count: dataPoint.doubles.length,
        indexes_count: dataPoint.indexes.length,
        event_type: dataPoint.blobs[0],
        test_id: dataPoint.blobs[1],
        variant_id: dataPoint.blobs[2],
        conversion_count: dataPoint.doubles[0]
      });

      this.env.ANALYTICS_ENGINE.writeDataPoint(dataPoint);

      console.log('[AnalyticsEventLogger] ✅ Conversion logged successfully to Analytics Engine');
      console.log('[AnalyticsEventLogger] ===============================');
    } catch (error) {
      console.error('[AnalyticsEventLogger] ❌ ERROR logging conversion to Analytics Engine:', error);
      console.error('[AnalyticsEventLogger] Data that failed to log:', data);
      console.error('[AnalyticsEventLogger] ===============================');
      // Don't throw error to prevent blocking the conversion endpoint
    }
  }
}
