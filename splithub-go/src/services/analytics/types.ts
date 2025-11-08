// src/services/analytics/types.ts

/**
 * Analytics Engine data structures and type definitions
 */

export interface AnalyticsDataPoint {
  blobs: string[];
  doubles: number[];
  indexes: string[];
}

// Raw query result row interfaces
export interface AnalyticsEngineRow {
  variant_id?: string;
  event_type?: string;
  total_events?: string | number;
  avg_time_on_page?: string | number;
  avg_scroll_depth?: string | number;
  avg_engagement_score?: string | number;
  day?: string;
  events_count?: string | number;
  timestamp?: string;
  _sample_interval?: string | number;
  [key: string]: any; // Allow for blob fields like blob1, blob2, etc.
}

export interface AnalyticsEngineResponse {
  data?: AnalyticsEngineRow[];
  error?: string;
  success?: boolean;
  meta?: {
    duration?: number;
    rows?: number;
  };
}

export interface ImpressionData {
  test_id: string;
  variant_id: string | null; // Allow null when no variant is selected
  country?: string;
  device?: string;
  os?: string;
  browser?: string;
  city?: string;
  language?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  ip_address?: string;
  user_agent?: string;
  referrer?: string;
  session_id?: string;
  user_id?: string;
  custom_attribute?: string;
  engagement_score?: number;
  time_on_page?: number;
  scroll_depth?: number;
}

export interface ConversionData extends ImpressionData {
  time_to_convert?: number;
  conversion_value?: number;
  revenue?: number;
}

export interface VariantStatistics {
  variant_id: string;
  total_impressions: number;
  total_conversions: number;
  conversion_rate: number;
  engagement_metrics: {
    avg_engagement_score: number;
    avg_time_on_page: number;
    avg_scroll_depth: number;
    avg_click_count: number;
    avg_focus_events: number;
    avg_mouse_movements: number;
    avg_key_strokes: number;
    avg_page_load_time: number;
    avg_session_duration: number;
    avg_bounce_rate: number;
    avg_page_views: number;
  };
  conversion_metrics: {
    avg_time_to_convert: number;
    avg_conversion_value: number;
    avg_revenue: number;
    avg_cost_per_click: number;
    avg_lifetime_value: number;
  };
  technical_metrics: {
    avg_viewport_width: number;
    avg_viewport_height: number;
    avg_custom_metric: number;
  };
  countries: { [key: string]: number };
  devices: { [key: string]: number };
  browsers: { [key: string]: number };
  os: { [key: string]: number };
  languages: { [key: string]: number };
  cities: { [key: string]: number };
  utm_sources: { [key: string]: number };
  utm_mediums: { [key: string]: number };
  utm_campaigns: { [key: string]: number };
  utm_terms: { [key: string]: number };
  utm_contents: { [key: string]: number };
  ip_addresses: { [key: string]: number };
  user_agents: { [key: string]: number };
  referrers: { [key: string]: number };
  session_ids: { [key: string]: number };
  user_ids: { [key: string]: number };
  custom_attributes: { [key: string]: number };
  // Conversion demographics (separate from impression demographics)
  conversion_demographics?: {
    countries: { [key: string]: number };
    devices: { [key: string]: number };
    browsers: { [key: string]: number };
    os: { [key: string]: number };
    languages: { [key: string]: number };
    cities: { [key: string]: number };
    utm_sources: { [key: string]: number };
    utm_mediums: { [key: string]: number };
    utm_campaigns: { [key: string]: number };
    utm_terms: { [key: string]: number };
    utm_contents: { [key: string]: number };
  };
}

export interface TimelineData {
  variant_id: string;
  day: string;
  hour?: string;
  impressions: number;
  conversions: number;
  ctr: number;
}

export interface TestMetrics {
  total_impressions: number;
  total_conversions: number;
}

export interface AggregatedTestData {
  variant_statistics: VariantStatistics[];
  timeline_data: TimelineData[];
  debug_info: {
    test_id: string;
    found_data: boolean;
    found_impressions?: boolean;
    available_event_types?: { [key: string]: number };
    variants_count?: number;
    total_impressions?: number;
    total_conversions?: number;
    timeline_entries?: number;
    error?: string;
    queries_executed?: number;
    optimization_applied?: boolean;
    data_summary?: any[];
    days_analyzed?: number;
  };
}
