// src/services/scheduler/domainBlockingService.ts
import { Env } from '../../types';
import { DatabaseService } from '../databaseService';

/**
 * Service responsible for domain blocking and test path caching
 */
export class DomainBlockingService extends DatabaseService {
  private env: Env;

  // Domains that should never be blocked (production/admin domains)
  private readonly NEVER_BLOCK_DOMAINS = [
    'splithub.io',
    'app.splithub.io',
    'dashboard.splithub.io',
    'api.splithub.io'
  ];

  constructor(env: Env) {
    super(env);
    this.env = env;
  }

  /**
   * Update domain block list - blocks domains without active tests
   */
  async updateDomainBlockList(): Promise<number> {
    console.log('[DomainBlockingService] Updating domain block list...');

    try {
      // Get all domains with their active tests
      const domainsWithTests = await this.query<{
        website_id: string;
        domain: string;
        active_tests_count: number;
        valid_page_paths: string;
      }>(
        `SELECT 
          w.website_id,
          w.domain,
          COUNT(CASE WHEN t.status IN ('active', 'in progress') AND (t.is_deleted = 0 OR t.is_deleted IS NULL) THEN 1 END) as active_tests_count,
          GROUP_CONCAT(CASE WHEN t.status IN ('active', 'in progress') AND (t.is_deleted = 0 OR t.is_deleted IS NULL) THEN t.page_path END) as valid_page_paths
         FROM websites w
         LEFT JOIN tests t ON w.website_id = t.website_id
         WHERE w.is_deleted = 0 OR w.is_deleted IS NULL
         GROUP BY w.website_id, w.domain`
      );

      let blockedCount = 0;

      // Update cache for each domain
      for (const domainData of domainsWithTests) {
        try {
          // Check if this domain should never be blocked
          const shouldNeverBlock = this.NEVER_BLOCK_DOMAINS.some(neverBlockDomain =>
            domainData.domain.includes(neverBlockDomain)
          );

          if (domainData.active_tests_count === 0 && !shouldNeverBlock) {
            // FIX: Additional check before blocking
            // Check cache to ensure there are really no active tests
            const shouldBlock = await this.shouldBlockDomainSafely(domainData.website_id, domainData.domain);

            if (shouldBlock) {
              await this.setDomainBlocked(domainData.website_id, domainData.domain, 'No active tests');
              blockedCount++;
            } else {
              console.log(`[DomainBlockingService] Skipping block for ${domainData.domain} - found active tests in cache or recent activity`);
              // Remove block if it existed (tests may have become active)
              await this.removeDomainBlock(domainData.website_id);
            }
          } else {
            if (shouldNeverBlock && domainData.active_tests_count === 0) {
              console.log(`[DomainBlockingService] Skipping block for protected domain: ${domainData.domain}`);
            }

            // Update list of valid paths for quick validation
            const validPaths = domainData.valid_page_paths ? domainData.valid_page_paths.split(',') : [];
            await this.updateValidPagePaths(domainData.website_id, validPaths);

            // Update test cache for each path
            await this.updateTestPathCache(domainData.website_id);

            // Remove block if it existed
            await this.removeDomainBlock(domainData.website_id);
          }
        } catch (error) {
          console.error(`[DomainBlockingService] Error updating block status for domain ${domainData.domain}:`, error);
          // Continue processing other domains
        }
      }

      console.log(`[DomainBlockingService] Updated ${domainsWithTests.length} domains, blocked ${blockedCount}`);
      return blockedCount;

    } catch (error) {
      console.error('[DomainBlockingService] Error updating domain block list:', error);
      throw error;
    }
  }

  /**
   * FIX: Safe check whether domain should be blocked
   * Checks both database and cache to avoid blocking legitimate domains
   */
  private async shouldBlockDomainSafely(websiteId: string, domain: string): Promise<boolean> {
    try {
      // 1. Check test cache - cache may already be updated by cache warming
      const cachedTests = await this.env.exredis.get(`cached_data:${websiteId}:tests`);
      if (cachedTests) {
        try {
          const testsData = JSON.parse(cachedTests);
          if (testsData.tests && Object.keys(testsData.tests).length > 0) {
            console.log(`[DomainBlockingService] Found ${Object.keys(testsData.tests).length} tests in cache for ${domain}, not blocking`);
            return false;
          }
        } catch (e) {
          console.log(`[DomainBlockingService] Invalid cache data for ${domain}, checking database`);
        }
      }

      // 2. Check recent domain activity - if activity was recent, don't block
      const recentActivity = await this.queryFirst<{ recent_count: number }>(
        `SELECT COUNT(*) as recent_count 
         FROM analytics_events 
         WHERE website_id = ? 
         AND timestamp > datetime('now', '-1 hour')
         LIMIT 1`,
        [websiteId]
      );

      if (recentActivity && recentActivity.recent_count > 0) {
        console.log(`[DomainBlockingService] Found ${recentActivity.recent_count} recent analytics events for ${domain} in last hour, not blocking`);
        return false;
      }

      // 3. Additional database check - verify once more that there are no active tests
      const activeTestsCheck = await this.queryFirst<{ count: number }>(
        `SELECT COUNT(*) as count 
         FROM tests 
         WHERE website_id = ? 
         AND status IN ('active', 'in progress') 
         AND (is_deleted = 0 OR is_deleted IS NULL)`,
        [websiteId]
      );

      if (activeTestsCheck && activeTestsCheck.count > 0) {
        console.log(`[DomainBlockingService] Found ${activeTestsCheck.count} active tests in database for ${domain}, not blocking`);
        return false;
      }

      // 4. If already blocked recently, don't block again (avoid spam)
      const existingBlock = await this.env.exredis.get(`domain_blocked:${websiteId}`);
      if (existingBlock) {
        try {
          const blockInfo = JSON.parse(existingBlock);
          const blockedAt = new Date(blockInfo.blocked_at);
          const timeSinceBlock = Date.now() - blockedAt.getTime();
          if (timeSinceBlock < 10 * 60 * 1000) { // Less than 10 minutes ago
            console.log(`[DomainBlockingService] Domain ${domain} was blocked recently, skipping re-block`);
            return false;
          }
        } catch (e) {
          console.log(`[DomainBlockingService] Invalid block info for ${domain}, proceeding with block check`);
        }
      }

      console.log(`[DomainBlockingService] Domain ${domain} has no active tests and no recent activity, safe to block`);
      return true;

    } catch (error) {
      console.error(`[DomainBlockingService] Error in safe blocking check for ${domain}:`, error);
      // In case of error, don't block (fail open)
      return false;
    }
  }

  /**
   * Blocks domain in cache
   */
  async setDomainBlocked(websiteId: string, domain: string, reason: string): Promise<void> {
    const blockInfo = {
      blocked: true,
      reason,
      blocked_at: new Date().toISOString(),
      domain
    };

    // Set block in KV with TTL 1 hour
    await this.env.exredis.put(`domain_blocked:${websiteId}`, JSON.stringify(blockInfo), { expirationTtl: 3600 });

    // FIX: More careful cache cleanup
    // Don't delete main test cache immediately, mark as "no active tests"
    const emptyTestCache = {
      website_id: websiteId,
      domain: domain,
      domains: [domain],
      tests: {} // Empty tests object
    };

    // Update cache with empty data instead of full deletion
    await this.env.exredis.put(`cached_data:${websiteId}:tests`, JSON.stringify(emptyTestCache), { expirationTtl: 3600 });

    // Set "no tests" cache for quick response
    await this.env.exredis.put(`no_tests:${websiteId}`, 'true', { expirationTtl: 600 }); // 10 minutes

    // Delete only specific caches
    await this.env.exredis.delete(`cached_data:${websiteId}:test_paths`);

    console.log(`[DomainBlockingService] Blocked domain ${domain} (${reason}) - cache updated with empty tests`);
  }

  /**
   * Removes domain block
   */
  async removeDomainBlock(websiteId: string): Promise<void> {
    // Remove block
    await this.env.exredis.delete(`domain_blocked:${websiteId}`);

    // Delete "no tests" cache
    await this.env.exredis.delete(`no_tests:${websiteId}`);

    console.log(`[DomainBlockingService] Removed block for website ${websiteId}`);
  }

  /**
   * Updates test cache for each page path
   */
  async updateTestPathCache(websiteId: string): Promise<void> {
    try {
      // Get all active tests with their variants for this domain
      const activeTests = await this.query<{
        test_id: string;
        test_name: string;
        page_path: string;
        variant_id: string;
        variant_name: string;
        full_url: string;
        traffic_percentage: number;
      }>(
        `SELECT 
           t.test_id, 
           t.name as test_name,
           t.page_path, 
           tv.variant_id,
           tv.name as variant_name,
           tv.full_url,
           t.traffic_percentage
         FROM tests t
         LEFT JOIN test_variants tv ON t.test_id = tv.test_id
         WHERE t.website_id = ? 
         AND t.status IN ('active', 'in progress')
         AND (t.is_deleted = 0 OR t.is_deleted IS NULL)`,
        [websiteId]
      );

      // Group tests by page_path and collect variants
      const testsByPath: { [path: string]: any } = {};

      for (const test of activeTests) {
        const path = test.page_path;
        if (!testsByPath[path]) {
          testsByPath[path] = {
            test_id: test.test_id,
            test_name: test.test_name,
            page_path: test.page_path,
            traffic_percentage: test.traffic_percentage,
            variants: [],
            website_id: websiteId
          };
        }

        // Add variant to test if it exists
        if (test.variant_id) {
          testsByPath[path].variants.push({
            variant_id: test.variant_id,
            variant_name: test.variant_name,
            full_url: test.full_url
          });
        }
      }

      // Cache test data for each path
      for (const [path, testData] of Object.entries(testsByPath)) {
        const cacheKey = `test_path:${websiteId}:${path}`;
        await this.env.exredis.put(
          cacheKey,
          JSON.stringify(testData),
          { expirationTtl: 3600 } // 1 hour
        );
      }

      // Also save general index of all paths for this domain
      const pathIndex = Object.keys(testsByPath);
      await this.env.exredis.put(
        `test_paths_index:${websiteId}`,
        JSON.stringify(pathIndex),
        { expirationTtl: 3600 }
      );

      console.log(`[DomainBlockingService] Updated test path cache for website ${websiteId}: ${pathIndex.length} paths, ${activeTests.length} total test variants`);

    } catch (error) {
      console.error(`[DomainBlockingService] Error updating test path cache for website ${websiteId}:`, error);
      // Don't throw here to avoid blocking other domains from being processed
    }
  }

  /**
   * Updates list of valid page paths for quick validation
   */
  async updateValidPagePaths(websiteId: string, validPaths: string[]): Promise<void> {
    if (validPaths.length === 0) return;

    // Create fast lookup for valid paths
    const pathLookup: { [path: string]: boolean } = {};
    validPaths.forEach(path => {
      if (path) {
        // Normalize path (remove query parameters for main check)
        const normalizedPath = path.split('?')[0];
        pathLookup[normalizedPath] = true;
        pathLookup[path] = true; // Also save full path
      }
    });

    // Save to cache with TTL 1 hour
    await this.env.exredis.put(
      `valid_paths:${websiteId}`,
      JSON.stringify(pathLookup),
      { expirationTtl: 3600 }
    );
  }

  /**
   * Checks if domain is blocked
   */
  async isDomainBlocked(websiteId: string): Promise<{ blocked: boolean; reason?: string }> {
    try {
      const blockInfoStr = await this.env.exredis.get(`domain_blocked:${websiteId}`);
      if (blockInfoStr) {
        const blockInfo = JSON.parse(blockInfoStr);
        return { blocked: true, reason: blockInfo.reason };
      }
      return { blocked: false };
    } catch (error) {
      console.error(`[DomainBlockingService] Error checking domain block status for ${websiteId}:`, error);
      // In case of error, don't block (fail open)
      return { blocked: false };
    }
  }

  /**
   * Quick validation check for page path
   */
  async isPagePathValid(websiteId: string, pagePath: string): Promise<boolean> {
    try {
      // Perform exact check through database for specific path
      return await this.checkPagePathInDatabase(websiteId, pagePath);
    } catch (error) {
      console.error(`[DomainBlockingService] Error checking page path validity for ${websiteId}:`, error);
      // In case of error, allow (fail open)
      return true;
    }
  }

  /**
   * Page path check through database (fallback)
   */
  private async checkPagePathInDatabase(websiteId: string, pagePath: string): Promise<boolean> {
    try {
      const normalizedPath = pagePath.split('?')[0];

      // First check for exact path match
      const exactTest = await this.queryFirst<{ test_id: string }>(
        `SELECT test_id FROM tests 
         WHERE website_id = ? 
         AND page_path = ?
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
        [websiteId, pagePath]
      );

      if (exactTest) return true;

      // If no exact match, check normalized path
      const normalizedTest = await this.queryFirst<{ test_id: string }>(
        `SELECT test_id FROM tests 
         WHERE website_id = ? 
         AND page_path = ?
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
        [websiteId, normalizedPath]
      );

      return !!normalizedTest;
    } catch (error) {
      console.error(`[DomainBlockingService] Error checking page path in database:`, error);
      return true; // fail open
    }
  }
}
