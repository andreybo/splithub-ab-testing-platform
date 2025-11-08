// src/services/impressionBlockingService.ts
import { Env } from '../types';
import { SchedulerService } from './schedulerService';

export interface BlockingResult {
  shouldBlock: boolean;
  reason?: string;
  bypass?: boolean; // for test mode
}

/**
 * Service for fast impression blocking
 * Checks domains and pages before processing impressions
 */
export class ImpressionBlockingService {
  private schedulerService: SchedulerService;
  private env: Env;

  constructor(env: Env) {
    this.env = env;
    this.schedulerService = new SchedulerService(env);
  }

  /**
   * Main check - should impression be blocked
   */
  async shouldBlockImpression(
    websiteId: string,
    pagePath: string,
    isTestMode: boolean = false,
    isVerificationMode: boolean = false
  ): Promise<BlockingResult> {

    // In test and verification mode allow everything
    if (isTestMode || isVerificationMode) {
      return {
        shouldBlock: false,
        bypass: true
      };
    }

    try {
      // 1. Check if domain is explicitly blocked
      const domainStatus = await this.schedulerService.isDomainBlocked(websiteId);
      if (domainStatus.blocked) {
        console.log(`[ImpressionBlockingService] Domain ${websiteId} is explicitly blocked: ${domainStatus.reason}`);
        return {
          shouldBlock: true,
          reason: `Domain blocked: ${domainStatus.reason}`
        };
      }

      // FIX: Use safe check instead of aggressive blocking
      const safeBlockingCheck = await this.shouldBlockSafely(websiteId, pagePath);
      if (safeBlockingCheck.shouldBlock) {
        console.log(`[ImpressionBlockingService] Safe blocking check failed for ${websiteId}: ${safeBlockingCheck.reason}`);
        return safeBlockingCheck;
      }

      console.log(`[ImpressionBlockingService] Allowing impression for ${websiteId} on path ${pagePath}`);
      return { shouldBlock: false };

    } catch (error) {
      console.error('[ImpressionBlockingService] Error checking impression blocking:', error);
      // In case of error don't block (fail open)
      return { shouldBlock: false };
    }
  }

  /**
   * FIX: Safe blocking check with multiple verifications
   */
  private async shouldBlockSafely(websiteId: string, pagePath: string): Promise<BlockingResult> {
    try {
      // 1. Check cache - if there are active tests, allow
      const cacheCheck = await this.checkActiveTestsInCache(websiteId);
      if (cacheCheck) {
        console.log(`[ImpressionBlockingService] Found active tests in cache for ${websiteId}`);
        return { shouldBlock: false };
      }

      // 2. If cache doesn't exist or is empty, check database directly
      console.log(`[ImpressionBlockingService] Cache empty for ${websiteId}, checking database...`);
      const dbCheck = await this.checkActiveTestsInDatabase(websiteId, pagePath);
      if (dbCheck) {
        console.log(`[ImpressionBlockingService] Found active tests in database for ${websiteId}`);
        return { shouldBlock: false };
      }

      // 3. Check recent activity - if there was activity, don't block
      const recentActivity = await this.checkRecentActivity(websiteId);
      if (recentActivity) {
        console.log(`[ImpressionBlockingService] Found recent activity for ${websiteId}, not blocking`);
        return { shouldBlock: false };
      }

      // 4. Only if all checks failed, block
      console.log(`[ImpressionBlockingService] No active tests or recent activity found for ${websiteId}`);
      return {
        shouldBlock: true,
        reason: 'No active tests found after comprehensive check'
      };

    } catch (error) {
      console.error(`[ImpressionBlockingService] Error in safe blocking check:`, error);
      // In case of error don't block (fail open)
      return { shouldBlock: false };
    }
  }

  /**
   * FIX: Check active tests in database
   */
  private async checkActiveTestsInDatabase(websiteId: string, pagePath: string): Promise<boolean> {
    try {
      const dbService = this.schedulerService as any; // Access to query methods

      // Check specifically this path
      const exactTest = await dbService.queryFirst(
        `SELECT test_id FROM tests 
         WHERE website_id = ? 
         AND page_path = ?
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
        [websiteId, pagePath]
      );

      if (exactTest) {
        console.log(`[ImpressionBlockingService] Found exact test match for ${websiteId} path ${pagePath}`);
        return true;
      }

      // Check any active tests for this website
      const anyTest = await dbService.queryFirst(
        `SELECT test_id FROM tests 
         WHERE website_id = ? 
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
        [websiteId]
      );

      if (anyTest) {
        console.log(`[ImpressionBlockingService] Found active tests for website ${websiteId}`);
        return true;
      }

      return false;
    } catch (error) {
      console.error(`[ImpressionBlockingService] Error checking database:`, error);
      return true; // fail open
    }
  }

  /**
   * FIX: Check recent activity
   */
  private async checkRecentActivity(websiteId: string): Promise<boolean> {
    try {
      const dbService = this.schedulerService as any;

      const recentActivity = await dbService.queryFirst(
        `SELECT COUNT(*) as count 
         FROM analytics_events 
         WHERE website_id = ? 
         AND timestamp > datetime('now', '-1 hour')
         LIMIT 1`,
        [websiteId]
      );

      const hasActivity = recentActivity && recentActivity.count > 0;
      if (hasActivity) {
        console.log(`[ImpressionBlockingService] Found ${recentActivity.count} recent events for ${websiteId}`);
      }

      return hasActivity;
    } catch (error) {
      console.error(`[ImpressionBlockingService] Error checking recent activity:`, error);
      return true; // fail open
    }
  }

  /**
   * Checks for active tests in cache
   */
  private async checkActiveTestsInCache(websiteId: string): Promise<boolean> {
    try {
      // Fast check through test cache
      const cachedTests = await this.env.exredis.get(`cached_data:${websiteId}:tests`);
      if (!cachedTests) {
        return false;
      }

      const testsData = JSON.parse(cachedTests);

      // Check if there are active tests
      if (Array.isArray(testsData)) {
        return testsData.some(test => test.status === 'active' || test.status === 'in progress');
      } else if (testsData.tests) {
        return Object.values(testsData.tests).some((test: any) =>
          test.status === 'active' || test.status === 'in progress'
        );
      }

      return false;
    } catch (error) {
      console.error('[ImpressionBlockingService] Error checking active tests in cache:', error);
      return true; // fail open
    }
  }

  /**
   * Gets blocking statistics for monitoring
   */
  async getBlockingStats(): Promise<{
    totalBlockedDomains: number;
    totalValidPaths: number;
    lastUpdate: string | null;
  }> {
    try {
      // Here you can add logic for collecting blocking statistics
      // For example, through separate counters in KV
      const stats = {
        totalBlockedDomains: 0,
        totalValidPaths: 0,
        lastUpdate: null as string | null
      };

      return stats;
    } catch (error) {
      console.error('[ImpressionBlockingService] Error getting blocking stats:', error);
      return {
        totalBlockedDomains: 0,
        totalValidPaths: 0,
        lastUpdate: null
      };
    }
  }

  /**
   * Forcefully updates blockings for domain (for emergency cases)
   */
  async forceUpdateDomainBlocking(websiteId: string): Promise<void> {
    try {
      // Remove old records
      await this.env.exredis.delete(`domain_blocked:${websiteId}`);
      await this.env.exredis.delete(`valid_paths:${websiteId}`);

      console.log(`[ImpressionBlockingService] Force updated blocking for website: ${websiteId}`);
    } catch (error) {
      console.error('[ImpressionBlockingService] Error force updating domain blocking:', error);
      throw error;
    }
  }
}
