// Drizzle schema for SplitHub
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// Users table
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
  isDeleted: integer('is_deleted').notNull().default(0),
});

// Projects table
export const projects = sqliteTable('projects', {
  projectId: text('project_id').primaryKey(),
  name: text('name').notNull(),
  userId: text('user_id').notNull(),
  description: text('description'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  maxImpressions: integer('max_impressions'),
  spentImpressions: integer('spent_impressions').default(0),
  reservedImpressions: integer('reserved_impressions').default(0),
  deletedImpressions: integer('deleted_impressions').default(0),
  isDeleted: integer('is_deleted').notNull().default(0),
});

// Websites table
export const websites = sqliteTable('websites', {
  websiteId: text('website_id').primaryKey(),
  projectId: text('project_id').notNull(),
  domain: text('domain').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  isDeleted: integer('is_deleted').notNull().default(0),
  excludeData: text('exclude_data'), // JSON array as TEXT
});

// Project access table
export const projectAccess = sqliteTable('project_access', {
  userId: text('user_id').notNull(),
  projectId: text('project_id').notNull(),
  email: text('email'),
  accessLevel: text('access_level').notNull(),
});

// Tests table
export const tests = sqliteTable('tests', {
  testId: text('test_id').primaryKey(),
  websiteId: text('website_id').notNull(),
  name: text('name').notNull(),
  status: text('status').notNull().default('inactive'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
  startDate: text('start_date'),
  endDate: text('end_date'),
  trafficPercentage: integer('traffic_percentage').default(100),
  impressionLimit: integer('impression_limit').default(0),
  spentImpressions: integer('spent_impressions').default(0),
  pagePath: text('page_path'),
  isDeleted: integer('is_deleted').notNull().default(0),
  frozen: text('frozen'),
  oldTest: integer('old_test').default(0),
  lastAggregated: text('last_aggregated'), // timestamp of last aggregation for incremental updates
});

// Test variants table
export const testVariants = sqliteTable('test_variants', {
  variantId: text('variant_id').primaryKey(),
  testId: text('test_id').notNull(),
  name: text('name').notNull(),
  fullUrl: text('full_url').notNull(),
  pagePath: text('page_path'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  isDeleted: integer('is_deleted').notNull().default(0),
});

// Conversions table
export const conversions = sqliteTable('conversions', {
  conversionId: text('conversion_id').primaryKey(),
  testId: text('test_id').notNull(),
  variantId: text('variant_id').notNull(),
  sessionId: text('session_id'),
  userId: text('user_id'),
  eventType: text('event_type').notNull(),
  eventValue: text('event_value'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  country: text('country'),
  city: text('city'),
  device: text('device'),
  browser: text('browser'),
  os: text('os'),
  language: text('language'),
  utmSource: text('utm_source'),
  utmMedium: text('utm_medium'),
  utmCampaign: text('utm_campaign'),
  utmTerm: text('utm_term'),
  utmContent: text('utm_content'),
  maxScrollDepth: integer('max_scroll_depth'),
  timeOnPage: integer('time_on_page'),
  // Enhanced engagement metrics (for legacy tests)
  clickCount: integer('click_count'),
  focusEvents: integer('focus_events'),
  pageViews: integer('page_views'),
  mouseMovements: integer('mouse_movements'),
  keyStrokes: integer('key_strokes'),
  pageLoadTime: integer('page_load_time'),
  viewportWidth: integer('viewport_width'),
  viewportHeight: integer('viewport_height'),
  engagementScore: integer('engagement_score'), // stored as integer (score * 100)
  // Milestone tracking (stored as 0/1 flags)
  scroll25Percent: integer('scroll_25_percent'),
  scroll50Percent: integer('scroll_50_percent'),
  scroll75Percent: integer('scroll_75_percent'),
  scroll100Percent: integer('scroll_100_percent'),
  session1Min: integer('session_1_min'),
  session5Min: integer('session_5_min'),
  session10Min: integer('session_10_min'),
  session20Min: integer('session_20_min'),
  // Element interaction counts
  buttonClicks: integer('button_clicks'),
  linkClicks: integer('link_clicks'),
  inputInteractions: integer('input_interactions'),
  formInteractions: integer('form_interactions'),
});

// Aggregated events table
export const aggregatedEvents = sqliteTable('aggregated_events', {
  id: text('id').primaryKey(),
  testId: text('test_id').notNull(),
  date: text('date').notNull(),
  country: text('country'),
  clicks: integer('clicks').default(0),
  scrolls: integer('scrolls').default(0),
  views: integer('views').default(0),
  utmSource: text('utm_source'),
  utmMedium: text('utm_medium'),
  utmCampaign: text('utm_campaign'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
});

// Aggregated variant data table
export const aggregatedVariantData = sqliteTable('aggregated_variant_data', {
  id: integer('id').primaryKey(),
  testId: text('test_id').notNull(),
  variantId: text('variant_id').notNull(),
  aggregatedAt: text('aggregated_at').notNull().default("datetime('now')"),
  impressions: integer('impressions').notNull().default(0),
  conversions: integer('conversions').notNull().default(0),
  ctr: text('ctr').notNull().default('0'), // stored as text/numeric
  avgMaxScrollDepth: text('avg_max_scroll_depth').default('0'),
  avgTimeOnPage: text('avg_time_on_page').default('0'),
  utmSources: text('utm_sources'), // JSON as TEXT
  utmMediums: text('utm_mediums'), // JSON as TEXT
  utmCampaigns: text('utm_campaigns'), // JSON as TEXT
  utmTerms: text('utm_terms'), // JSON as TEXT
  utmContents: text('utm_contents'), // JSON as TEXT
  devices: text('devices'), // JSON as TEXT
  os: text('os'), // JSON as TEXT
  languages: text('languages'), // JSON as TEXT
  cities: text('cities'), // JSON as TEXT
  countries: text('countries'), // JSON as TEXT
  browsers: text('browsers'), // JSON as TEXT
  avgTimeSinceImpression: text('avg_time_since_impression').default('0'),
  // Enhanced engagement metrics (stored as text/numeric for legacy compatibility)
  avgEngagementScore: text('avg_engagement_score').default('0'),
  avgClickCount: text('avg_click_count').default('0'),
  avgFocusEvents: text('avg_focus_events').default('0'),
  avgPageViews: text('avg_page_views').default('0'),
  avgMouseMovements: text('avg_mouse_movements').default('0'),
  avgKeyStrokes: text('avg_key_strokes').default('0'),
  avgPageLoadTime: text('avg_page_load_time').default('0'),
  // Milestone percentages (text format for legacy compatibility)
  scroll25Percent: text('scroll_25_percent').default('0'),
  scroll50Percent: text('scroll_50_percent').default('0'),
  scroll75Percent: text('scroll_75_percent').default('0'),
  scroll100Percent: text('scroll_100_percent').default('0'),
  session1Min: text('session_1_min').default('0'),
  session5Min: text('session_5_min').default('0'),
  session10Min: text('session_10_min').default('0'),
  session20Min: text('session_20_min').default('0'),
  // Element interactions (text format)
  avgButtonClicks: text('avg_button_clicks').default('0'),
  avgLinkClicks: text('avg_link_clicks').default('0'),
  avgInputInteractions: text('avg_input_interactions').default('0'),
  avgFormInteractions: text('avg_form_interactions').default('0'),

  // Geographic analytics breakdown
  regionsData: text('regions_data'), // JSON: {region: {impressions, conversions, ctr}}
  continentsData: text('continents_data'), // JSON: continent analytics
  timezonesData: text('timezones_data'), // JSON: timezone analytics

  // Advanced engagement metrics
  avgViewportWidth: text('avg_viewport_width').default('0'),
  avgViewportHeight: text('avg_viewport_height').default('0'),
  bounceRate: text('bounce_rate').default('0'), // % users with <5s session
  returnVisitorRate: text('return_visitor_rate').default('0'),

  // Performance metrics
  avgPageLoadTimeMs: text('avg_page_load_time_ms').default('0'),
  performanceScores: text('performance_scores'), // JSON: performance breakdown

  // Conversion funnel metrics
  conversionFunnelData: text('conversion_funnel_data'), // JSON: funnel stages
  avgTimeToConvert: text('avg_time_to_convert_seconds').default('0'),
  conversionsByTimeOfDay: text('conversions_by_time_of_day'), // JSON: hourly breakdown
  conversionsByDayOfWeek: text('conversions_by_day_of_week'), // JSON: daily breakdown

  // User behavior patterns
  userJourneyData: text('user_journey_data'), // JSON: navigation patterns
  exitPagesData: text('exit_pages_data'), // JSON: where users exit
  entryPagesData: text('entry_pages_data'), // JSON: where users enter

  // A/B test specific metrics
  statisticalSignificance: text('statistical_significance').default('0'), // confidence level
  sampleSize: integer('sample_size').default(0),
  confidenceInterval: text('confidence_interval'), // JSON: {lower, upper}
  pValue: text('p_value').default('1.0'),

  // Campaign and traffic analysis
  trafficSourcesData: text('traffic_sources_data'), // JSON: detailed source breakdown
  campaignPerformance: text('campaign_performance'), // JSON: UTM campaign analysis
  referrerData: text('referrer_data'), // JSON: referring domains/pages
  socialMediaData: text('social_media_data'), // JSON: social platform analytics

  // Device and technology analytics
  deviceModelsData: text('device_models_data'), // JSON: specific device models
  screenResolutionsData: text('screen_resolutions_data'), // JSON: screen size analytics
  browserVersionsData: text('browser_versions_data'), // JSON: browser version breakdown
  operatingSystemVersions: text('operating_system_versions'), // JSON: OS version data

  // User engagement depth
  sessionQualityScore: text('session_quality_score').default('0'), // composite score
  contentInteractionRate: text('content_interaction_rate').default('0'),
  averageSessionDepth: text('average_session_depth').default('0'), // pages per session

  // Advanced conversion metrics
  microConversionsData: text('micro_conversions_data'), // JSON: small conversion events
  conversionValueData: text('conversion_value_data'), // JSON: monetary value if applicable
  customerLifetimeValue: text('customer_lifetime_value'), // JSON: LTV estimates

  // Error and technical metrics
  errorRatesData: text('error_rates_data'), // JSON: JS errors, load failures
  pageSpeedMetrics: text('page_speed_metrics'), // JSON: Core Web Vitals
  accessibilityScores: text('accessibility_scores'), // JSON: a11y metrics

  // Cohort and retention data
  cohortAnalysisData: text('cohort_analysis_data'), // JSON: user cohort performance
  retentionRates: text('retention_rates'), // JSON: return visit patterns

  // Real-time analytics summary
  lastUpdateTimestamp: text('last_update_timestamp'),
  dataFreshnessScore: text('data_freshness_score').default('100'), // how recent the data is
  aggregationNotes: text('aggregation_notes'), // Any issues or notes during aggregation
});

// Aggregated timeline data table
export const aggregatedTimelineData = sqliteTable('aggregated_timeline_data', {
  id: integer('id').primaryKey(),
  testId: text('test_id').notNull(),
  variantId: text('variant_id').notNull(),
  day: text('day').notNull(), // stored as DATE string
  impressions: integer('impressions').notNull(),
  conversions: integer('conversions').notNull(),
  ctr: text('ctr').notNull(), // stored as text/numeric
});

// Targeting rules table
export const targetingRules = sqliteTable('targeting_rules', {
  id: text('id').primaryKey(),
  testId: text('test_id').notNull(),
  rules: text('rules').notNull(), // JSON as TEXT
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});
