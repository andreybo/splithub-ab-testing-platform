// src/services/targetingService.ts

import { DatabaseService } from './databaseService';
import { Env } from '../types';
import {
  TargetingRule,
  TargetingRuleConfig,
  TargetingEvaluationContext,
  TargetingEvaluationResult,
  TestTargetingRules
} from '../models/targetingRules';

/**
 * Service for handling targeting rules evaluation
 */
export class TargetingService extends DatabaseService {
  constructor(env: Env) {
    super(env);
  }

  /**
   * Get targeting rules for a test
   */
  async getTargetingRules(testId: string): Promise<TestTargetingRules | null> {
    try {
      const rules = await this.query<TargetingRule>(
        'SELECT * FROM test_targeting_rules WHERE test_id = ? ORDER BY priority ASC',
        [testId]
      );

      if (!rules || rules.length === 0) {
        return {
          test_id: testId,
          rules: [],
          default_behavior: 'include' // By default show test to everyone
        };
      }

      // Parse rule_config from JSON string to object
      const parsedRules = rules.map(rule => ({
        ...rule,
        rule_config: typeof rule.rule_config === 'string'
          ? JSON.parse(rule.rule_config)
          : rule.rule_config
      }));

      return {
        test_id: testId,
        rules: parsedRules,
        default_behavior: 'include'
      };
    } catch (error) {
      console.error('Error fetching targeting rules:', error);
      return null;
    }
  }

  /**
   * Evaluate if a user should see the test based on targeting rules
   */
  async evaluateTargeting(
    testId: string,
    context: TargetingEvaluationContext
  ): Promise<TargetingEvaluationResult> {
    try {
      const targetingRules = await this.getTargetingRules(testId);

      if (!targetingRules || targetingRules.rules.length === 0) {
        return {
          should_show_test: true,
          matched_rules: [],
          evaluation_reason: 'No targeting rules configured - showing to all users'
        };
      }

      const matchedRules: string[] = [];
      let shouldShow = targetingRules.default_behavior === 'include';

      // Evaluate rules in priority order
      for (const rule of targetingRules.rules) {
        const ruleMatches = this.evaluateRule(rule, context);

        if (ruleMatches) {
          matchedRules.push(rule.rule_id);

          // If it's an include rule and matches, show the test
          // If it's an exclude rule and matches, don't show the test
          shouldShow = rule.is_include;

          // Break on first match for priority-based evaluation
          break;
        }
      }

      return {
        should_show_test: shouldShow,
        matched_rules: matchedRules,
        evaluation_reason: matchedRules.length > 0
          ? `Matched rules: ${matchedRules.join(', ')}`
          : `No rules matched - using default behavior: ${targetingRules.default_behavior}`
      };

    } catch (error) {
      console.error('Error evaluating targeting:', error);
      // On error, default to showing the test
      return {
        should_show_test: true,
        matched_rules: [],
        evaluation_reason: 'Error during evaluation - defaulting to show'
      };
    }
  }

  /**
   * Evaluate a single targeting rule
   */
  private evaluateRule(rule: TargetingRule, context: TargetingEvaluationContext): boolean {
    const config = rule.rule_config;

    switch (rule.rule_type) {
      case 'url_targeting':
        return this.evaluateUrlTargeting(config, context);

      case 'device_type':
        return this.evaluateDeviceType(config, context);

      case 'visitor_type':
        return this.evaluateVisitorType(config, context);

      case 'country':
        return this.evaluateCountry(config, context);

      case 'browser_language':
        return this.evaluateBrowserLanguage(config, context);

      case 'traffic_source':
        return this.evaluateTrafficSource(config, context);

      case 'referrer':
        return this.evaluateReferrer(config, context);

      case 'url_parameter':
        return this.evaluateUrlParameters(config, context);

      case 'browser':
        return this.evaluateBrowser(config, context);

      case 'os':
        return this.evaluateOS(config, context);

      case 'region':
        return this.evaluateRegion(config, context);

      case 'city':
        return this.evaluateCity(config, context);

      case 'segment':
        return this.evaluateSegment(config, context);

      case 'event':
        return this.evaluateEvent(config, context);

      case 'ip_exclusion':
        return this.evaluateIPExclusion(config, context);

      default:
        console.warn(`Unknown rule type: ${rule.rule_type}`);
        return false;
    }
  }

  private evaluateUrlTargeting(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.url_patterns || config.url_patterns.length === 0) return true;

    const matchType = config.url_match_type || 'exact';
    const targetUrl = context.current_url;

    return config.url_patterns.some(pattern => {
      switch (matchType) {
        case 'exact':
          return targetUrl === pattern;
        case 'contains':
          return targetUrl.includes(pattern);
        case 'starts_with':
          return targetUrl.startsWith(pattern);
        case 'ends_with':
          return targetUrl.endsWith(pattern);
        case 'regex':
          try {
            return new RegExp(pattern).test(targetUrl);
          } catch {
            return false;
          }
        default:
          return false;
      }
    });
  }

  private evaluateDeviceType(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.device_types || config.device_types.length === 0) return true;
    return config.device_types.includes(context.device_type as any);
  }

  private evaluateVisitorType(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.visitor_types || config.visitor_types.length === 0) return true;
    return config.visitor_types.includes(context.visitor_type);
  }

  private evaluateCountry(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.countries || config.countries.length === 0) return true;
    return config.countries.includes(context.country);
  }

  private evaluateBrowserLanguage(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.browser_languages || config.browser_languages.length === 0) return true;
    return config.browser_languages.includes(context.browser_language);
  }

  private evaluateTrafficSource(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    // Check any UTM parameter matches
    if (config.utm_sources && config.utm_sources.length > 0 && context.utm_source) {
      if (!config.utm_sources.includes(context.utm_source)) return false;
    }

    if (config.utm_mediums && config.utm_mediums.length > 0 && context.utm_medium) {
      if (!config.utm_mediums.includes(context.utm_medium)) return false;
    }

    if (config.utm_campaigns && config.utm_campaigns.length > 0 && context.utm_campaign) {
      if (!config.utm_campaigns.includes(context.utm_campaign)) return false;
    }

    if (config.utm_terms && config.utm_terms.length > 0 && context.utm_term) {
      if (!config.utm_terms.includes(context.utm_term)) return false;
    }

    if (config.utm_contents && config.utm_contents.length > 0 && context.utm_content) {
      if (!config.utm_contents.includes(context.utm_content)) return false;
    }

    return true;
  }

  private evaluateReferrer(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.referrer_patterns || config.referrer_patterns.length === 0) return true;
    if (!context.referrer) return false;

    const matchType = config.referrer_match_type || 'contains';

    return config.referrer_patterns.some(pattern => {
      switch (matchType) {
        case 'exact':
          return context.referrer === pattern;
        case 'contains':
          return context.referrer!.includes(pattern);
        case 'domain':
          try {
            const referrerDomain = new URL(context.referrer!).hostname;
            return referrerDomain === pattern || referrerDomain.endsWith(`.${pattern}`);
          } catch {
            return false;
          }
        default:
          return false;
      }
    });
  }

  private evaluateUrlParameters(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.url_parameters || config.url_parameters.length === 0) return true;

    return config.url_parameters.every(paramRule => {
      const paramValue = context.url_parameters[paramRule.parameter_name];

      // If parameter doesn't exist
      if (paramValue === undefined) return false;

      // If we only care about parameter existence
      if (!paramRule.parameter_value) return true;

      // Match parameter value
      const matchType = paramRule.match_type || 'exact';
      switch (matchType) {
        case 'exact':
          return paramValue === paramRule.parameter_value;
        case 'contains':
          return paramValue.includes(paramRule.parameter_value);
        default:
          return false;
      }
    });
  }

  private evaluateBrowser(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.browsers || config.browsers.length === 0) return true;
    return config.browsers.includes(context.browser);
  }

  private evaluateOS(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.operating_systems || config.operating_systems.length === 0) return true;
    return config.operating_systems.includes(context.operating_system);
  }

  private evaluateRegion(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.regions || config.regions.length === 0) return true;
    return config.regions.includes(context.region);
  }

  private evaluateCity(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.cities || config.cities.length === 0) return true;
    return config.cities.includes(context.city);
  }

  private evaluateSegment(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.segment_attributes || config.segment_attributes.length === 0) return true;
    if (!context.custom_attributes) return false;

    return config.segment_attributes.every(segmentRule => {
      const attrValue = context.custom_attributes![segmentRule.attribute_name];
      const operator = segmentRule.operator || 'equals';

      switch (operator) {
        case 'exists':
          return attrValue !== undefined;
        case 'equals':
          return attrValue === segmentRule.attribute_value;
        case 'not_equals':
          return attrValue !== segmentRule.attribute_value;
        case 'contains':
          return attrValue && typeof attrValue === 'string' && attrValue.includes(segmentRule.attribute_value || '');
        default:
          return false;
      }
    });
  }

  private evaluateEvent(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.event_names || config.event_names.length === 0) return true;
    if (!context.events || context.events.length === 0) return false;

    return config.event_names.some(eventName => {
      return context.events!.some(event => {
        if (event.name !== eventName) return false;

        // Check event properties if specified
        if (config.event_properties && config.event_properties.length > 0) {
          return config.event_properties.every(propRule => {
            const propValue = event.properties?.[propRule.property_name];
            const operator = propRule.operator || 'equals';

            switch (operator) {
              case 'exists':
                return propValue !== undefined;
              case 'equals':
                return propValue === propRule.property_value;
              case 'not_equals':
                return propValue !== propRule.property_value;
              case 'contains':
                return propValue && typeof propValue === 'string' && propValue.includes(propRule.property_value || '');
              default:
                return false;
            }
          });
        }

        return true;
      });
    });
  }

  private evaluateIPExclusion(config: TargetingRuleConfig, context: TargetingEvaluationContext): boolean {
    if (!config.ip_addresses && !config.ip_ranges) return true;

    const userIP = context.ip_address;
    if (!userIP) return true;

    // Check exact IP matches
    if (config.ip_addresses && config.ip_addresses.includes(userIP)) {
      return false; // IP is excluded
    }

    // Check IP ranges (CIDR notation)
    if (config.ip_ranges) {
      for (const range of config.ip_ranges) {
        if (this.isIPInRange(userIP, range)) {
          return false; // IP is in excluded range
        }
      }
    }

    return true; // IP is not excluded
  }

  private isIPInRange(ip: string, range: string): boolean {
    // Basic CIDR range check implementation
    try {
      const [rangeIP, prefixLength] = range.split('/');
      const rangeBits = parseInt(prefixLength, 10);

      // Simple IPv4 implementation
      const ipToNumber = (ip: string) => {
        return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0);
      };

      const ipNum = ipToNumber(ip);
      const rangeNum = ipToNumber(rangeIP);
      const mask = (-1 << (32 - rangeBits)) >>> 0;

      return (ipNum & mask) === (rangeNum & mask);
    } catch {
      return false;
    }
  }

  /**
   * Generate UUID v4 compatible string
   */
  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /**
   * Create or update targeting rules for a test
   */
  async saveTargetingRules(testId: string, rules: Omit<TargetingRule, 'rule_id' | 'test_id' | 'created_at'>[]): Promise<TargetingRule[]> {
    try {
      console.log(`Saving ${rules.length} targeting rules for test ${testId}`);

      // First, test database connection
      try {
        await this.query('SELECT 1 as test');
        console.log('Database connection test: OK');
      } catch (dbError) {
        console.error('Database connection failed:', dbError);
        throw new Error(`Database connection failed: ${(dbError as Error).message || String(dbError)}`);
      }

      // Check if table exists
      try {
        const tableCheck = await this.query(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='test_targeting_rules'"
        );
        console.log('Table exists check:', tableCheck.length > 0 ? 'YES' : 'NO');
      } catch (tableError) {
        console.error('Table check failed:', tableError);
      }

      // Delete existing rules for this test
      try {
        console.log(`Deleting existing rules for test ${testId}`);
        const deleteResult = await this.write(
          'DELETE FROM test_targeting_rules WHERE test_id = ?',
          [testId]
        );
        console.log('Delete result:', deleteResult);
      } catch (deleteError) {
        console.error('Delete failed:', deleteError);
        throw new Error(`Failed to delete existing rules: ${(deleteError as Error).message || String(deleteError)}`);
      }

      // If no rules to insert, return empty array
      if (rules.length === 0) {
        console.log('No rules to save, returning empty array');
        return [];
      }

      // Insert new rules one by one
      const newRules: TargetingRule[] = [];

      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        const newRule: TargetingRule = {
          rule_id: this.generateUUID(),
          test_id: testId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...rule
        };

        try {
          console.log(`Inserting rule ${i + 1}/${rules.length}:`, newRule.rule_type);

          const insertResult = await this.write(
            'INSERT INTO test_targeting_rules (rule_id, test_id, rule_type, rule_config, is_include, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              newRule.rule_id,
              newRule.test_id,
              newRule.rule_type,
              JSON.stringify(newRule.rule_config),
              newRule.is_include ? 1 : 0,
              newRule.priority,
              newRule.created_at,
              newRule.updated_at
            ]
          );

          console.log(`Insert result for rule ${newRule.rule_id}:`, insertResult);
          newRules.push(newRule);

        } catch (insertError) {
          console.error(`Error inserting rule ${i + 1}:`, insertError);
          console.error('Rule data:', JSON.stringify(newRule, null, 2));
          throw new Error(`Failed to insert rule ${i + 1}: ${(insertError as Error).message || String(insertError)}`);
        }
      }

      console.log(`Successfully saved ${newRules.length} targeting rules`);
      return newRules;

    } catch (error) {
      console.error('Error in saveTargetingRules:', error);
      console.error('Error stack:', (error as Error).stack);
      throw error;
    }
  }
}