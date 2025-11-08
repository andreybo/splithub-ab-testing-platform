// src/models/targetingRules.ts

export interface TargetingRule {
  rule_id: string;
  test_id: string;
  rule_type: TargetingRuleType;
  rule_config: TargetingRuleConfig;
  is_include: boolean; // true = include, false = exclude
  priority: number;
  created_at: string;
  updated_at?: string;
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
    parameter_value?: string; // if null, then any value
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

  // Google Analytics Audiences
  ga_audience_ids?: string[];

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

  // GA context (if available)
  ga_client_id?: string;
  ga_audiences?: string[];
}

export interface TestTargetingRules {
  test_id: string;
  rules: TargetingRule[];
  default_behavior: 'include' | 'exclude'; // if no rule matches
}

export interface TargetingEvaluationResult {
  should_show_test: boolean;
  matched_rules: string[]; // IDs of rules that matched
  evaluation_reason: string;
}
