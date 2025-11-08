/**
 * Test model
 */
export interface Test {
  test_id: string;
  website_id: string;
  start_date?: string;
  end_date?: string;
  name: string;
  page_path: string;
  status: string;
  test_type: string;
  traffic_percentage?: number;
  created_at: string;
  variants_amount: number;
  impression_limit?: number;
  is_deleted: boolean;
  full_url: string;
  spent_impressions?: number;
  description?: string;
  variants?: TestVariant[];
  frozen?: string;
  old_test?: number;
  targeting_rules?: TargetingRule[]; // Associated targeting rules
}

/**
 * Test variant model
 */
export interface TestVariant {
  variant_id: string;
  test_id: string;
  name: string;
  variant_name?: string; // Some APIs use this field instead of name
  full_url: string;
  page_path: string;
  created_at: string;
  updated_at?: string;
  tempId?: string; // Used for locally created variants that don't have a server ID yet
  isNew?: boolean; // Flag for newly created variants
}

/**
 * Project model
 */
export interface Project {
  project_id: string;
  name: string;
  user_id: string;
  description?: string;
  created_at?: string;
  max_impressions?: number;
  spent_impressions?: number;
  reserved_impressions?: number;
  deleted_impressions?: number;
  is_deleted?: boolean;
}

/**
 * Website model
 */
export interface Website {
  website_id: string;
  project_id: string;
  domain: string;
  created_at?: string;
  is_deleted?: boolean;
  exclude_data?: string[];
}

/**
 * Project access model
 */
export interface ProjectAccess {
  user_id: string;
  email?: string;
  access_level: string;
  project_id: string;
}

/**
 * Test details for updating
 */
export interface TestDetails {
  test_id: string;
  start_date?: string | null;
  end_date?: string | null;
  status?: string;
  traffic_percentage: number;
  impression_limit: number;
  variants: {
    variant_id?: string | null;
    name: string;
    full_url: string;
    page_path: string;
  }[];
  variants_to_delete?: string[];
  frozen?: string | null;
}

/**
 * Impression update model
 */
export interface ImpressionUpdate {
  projectId: string;
  impressionLimit: number;
  action: 'add' | 'subtract' | 'transfer';
}

/**
 * Aggregated test statistics
 */
export interface AggregatedTestData {
  test_id: string;
  global_statistics: {
    test_details: Test;
    total_views: number;
    total_conversions: number;
    conversion_rate: number;
    // Other global statistics
  };
  variant_statistics: VariantStatistics[];
}

/**
 * Statistics for a single variant
 */
export interface VariantStatistics {
  variant_id: string;
  variant_name: string;
  full_url: string;
  views: number;
  conversions: number;
  conversion_rate: number;
  devices?: Record<string, number>;
  browsers?: Record<string, number>;
  os?: Record<string, number>;
  languages?: Record<string, number>;
  countries?: Record<string, number>;
  cities?: Record<string, number>;
  utm_sources?: Record<string, number>;
  utm_mediums?: Record<string, number>;
  utm_campaigns?: Record<string, number>;
  utm_terms?: Record<string, number>;
  utm_contents?: Record<string, number>;
}

/**
 * Targeting Rule types
 */
export interface TargetingRule {
  rule_id?: string;
  test_id: string;
  rule_type: TargetingRuleType;
  rule_config: TargetingRuleConfig;
  is_include: boolean; // true = include users, false = exclude users
  priority: number;
  created_at?: string;
  updated_at?: string;
  id?: string; // For local component state
  isNew?: boolean; // For newly created rules
}

export type TargetingRuleType =
  | 'url_targeting'
  | 'device_type'
  | 'visitor_type'
  | 'country'
  | 'browser_language'
  | 'traffic_source'
  | 'referrer'
  | 'url_parameter'
  | 'browser'
  | 'os'
  | 'region'
  | 'city'
  | 'segment'
  | 'event'
  | 'ip_exclusion';

export interface TargetingRuleConfig {
  // URL Targeting Rules
  url_patterns?: string[];
  url_match_type?: 'exact' | 'contains' | 'starts_with' | 'ends_with' | 'regex';

  // Device Type Rules
  device_types?: ('mobile' | 'tablet' | 'desktop')[];

  // Visitor Type Rules
  visitor_types?: ('new' | 'returning')[];

  // Geographic Rules
  countries?: string[];
  regions?: string[];
  cities?: string[];

  // Browser & Language Rules
  browsers?: string[];
  browser_languages?: string[];

  // OS Rules
  operating_systems?: string[];

  // Traffic Source Rules
  utm_sources?: string[];
  utm_mediums?: string[];
  utm_campaigns?: string[];
  utm_terms?: string[];
  utm_contents?: string[];

  // Referrer Rules
  referrer_patterns?: string[];
  referrer_match_type?: 'exact' | 'contains' | 'domain';

  // URL Parameter Rules
  url_parameters?: {
    parameter_name: string;
    parameter_value?: string;
    match_type?: 'exact' | 'contains';
  }[];

  // Segment Rules (custom attributes)
  segment_attributes?: {
    attribute_name: string;
    attribute_value?: string;
    operator?: 'equals' | 'not_equals' | 'contains' | 'exists';
  }[];

  // Event Rules
  event_names?: string[];
  event_properties?: {
    property_name: string;
    property_value?: string;
    operator?: 'equals' | 'not_equals' | 'contains' | 'exists';
  }[];

  // IP Exclusion Rules
  ip_addresses?: string[];
  ip_ranges?: string[]; // CIDR notation
}

export interface TargetingEvaluationContext {
  // URL context
  current_url: string;
  page_path: string;
  url_parameters: Record<string, string>;

  // User context
  device_type: string;
  browser: string;
  operating_system: string;
  browser_language: string;

  // Geographic context
  country: string;
  region: string;
  city: string;

  // Traffic context
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;

  // Visitor context
  visitor_type: 'new' | 'returning';
  visitor_id: string;

  // Session context
  ip_address: string;
  user_agent: string;

  // Custom context
  custom_attributes?: Record<string, any>;
  events?: Array<{
    name: string;
    properties?: Record<string, any>;
    timestamp: string;
  }>;
}