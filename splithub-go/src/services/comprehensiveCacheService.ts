// src/services/comprehensiveCacheService.ts

import { Env } from '../types';
import { DatabaseService } from './databaseService';

/**
 * Comprehensive cache service that manages all types of caching in the system
 * This service coordinates cache updates across all cache layers when tests are activated/deactivated
 */
export class ComprehensiveCacheService extends DatabaseService {
  private env: Env;

  constructor(env: Env) {
    super(env);
    this.env = env;
  }

  /**
   * Complete cache refresh for a test activation
   * This method handles ALL cache types that need to be updated when a test is activated
   */
  async refreshAllCachesForTestActivation(testId: string): Promise<void> {
    console.log(`[ComprehensiveCacheService] Starting complete cache refresh for test activation: ${testId}`);

    try {
      // Get test and website information
      const testData = await this.queryFirst<any>(
        'SELECT test_id, website_id, page_path, status FROM tests WHERE test_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
        [testId]
      );

      if (!testData) {
        console.error(`[ComprehensiveCacheService] Test ${testId} not found or is deleted`);
        return;
      }

      const { website_id: websiteId } = testData;

      console.log(`[ComprehensiveCacheService] Refreshing all caches for website: ${websiteId}`);

      // FIX: First remove domain block if it exists (test is being activated)
      await this.removeDomainBlockIfExists(websiteId);

      // Step 1: Invalidate Split Cache
      await this.invalidateSplitCache(websiteId);

      // Step 2: Update Test Cache
      await this.updateTestCache(websiteId);

      // Step 3: Update General Website Cache
      await this.updateWebsiteCache(websiteId);

      // Step 4: Warm up caches
      await this.warmCaches(websiteId);

      // Step 5: Clear "no tests" cache
      await this.clearNoTestsCache(websiteId);

      // Step 6: Update test paths cache
      await this.updateTestPathsCache(websiteId);

      // FIX: Don't update domain blocking cache when activating test
      // (this could lead to domain blocking due to race condition)
      console.log(`[ComprehensiveCacheService] Skipping domain blocking cache update for test activation`);

      console.log(`[ComprehensiveCacheService] ✅ Complete cache refresh completed for test ${testId}`);

    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Error during comprehensive cache refresh for test ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Complete cache refresh for a test deactivation
   * This method handles ALL cache types that need to be updated when a test is deactivated
   */
  async refreshAllCachesForTestDeactivation(testId: string): Promise<void> {
    console.log(`[ComprehensiveCacheService] Starting complete cache refresh for test deactivation: ${testId}`);

    try {
      // Get test and website information
      const testData = await this.queryFirst<any>(
        'SELECT test_id, website_id, page_path, status FROM tests WHERE test_id = ?',
        [testId]
      );

      if (!testData) {
        console.error(`[ComprehensiveCacheService] Test ${testId} not found`);
        return;
      }

      const { website_id: websiteId } = testData;

      console.log(`[ComprehensiveCacheService] Refreshing all caches for deactivated test on website: ${websiteId}`);

      // Step 1: Invalidate Split Cache
      await this.invalidateSplitCache(websiteId);

      // Step 2: Update Test Cache (will cache "no active tests" if needed)
      await this.updateTestCache(websiteId);

      // Step 3: Update Domain Blocking Cache
      await this.updateDomainBlockingCache();

      // Step 4: Update General Website Cache
      await this.updateWebsiteCache(websiteId);

      // Step 5: Warm caches for "no tests" state
      await this.warmCaches(websiteId);

      // Step 6: Update test paths cache (remove inactive paths)
      await this.updateTestPathsCache(websiteId);

      // Step 7: Cache "no tests" state if no active tests remain
      await this.cacheNoTestsStateIfNeeded(websiteId);

      console.log(`[ComprehensiveCacheService] ✅ Complete cache refresh completed for deactivated test ${testId}`);

    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Error during comprehensive cache refresh for test deactivation ${testId}:`, error);
      throw error;
    }
  }

  /**
   * Invalidate split cache for a website
   */
  private async invalidateSplitCache(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Invalidating split cache for website: ${websiteId}`);

      const { SplitCacheService } = await import('./splitCacheService');
      const splitCacheService = new SplitCacheService(this.env);
      await splitCacheService.invalidateWebsiteCache(websiteId);

      console.log(`[ComprehensiveCacheService] ✅ Split cache invalidated for website: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to invalidate split cache for website ${websiteId}:`, error);
    }
  }

  /**
   * Update test cache using TestCacheService
   */
  private async updateTestCache(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Updating test cache for website: ${websiteId}`);

      const { TestCacheService } = await import('./scheduler/testCacheService');
      const testCacheService = new TestCacheService(this.env);
      await testCacheService.updateTestCache(websiteId);

      console.log(`[ComprehensiveCacheService] ✅ Test cache updated for website: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to update test cache for website ${websiteId}:`, error);
    }
  }

  /**
   * Update domain blocking cache
   */
  private async updateDomainBlockingCache(): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Updating domain blocking cache`);

      const { DomainBlockingService } = await import('./scheduler/domainBlockingService');
      const domainBlockingService = new DomainBlockingService(this.env);
      await domainBlockingService.updateDomainBlockList();

      console.log(`[ComprehensiveCacheService] ✅ Domain blocking cache updated`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to update domain blocking cache:`, error);
    }
  }

  /**
   * Update general website cache using the main cache update mechanism
   */
  private async updateWebsiteCache(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Updating general website cache for: ${websiteId}`);

      // Call the main cache update mechanism from updateCache route logic
      const response = await fetch(`${this.getWorkerBaseUrl()}/update-cache/${websiteId}`, {
        method: 'GET',
        headers: {
          'CF-Worker': 'internal-request'
        }
      });

      if (!response.ok) {
        throw new Error(`Cache update request failed: ${response.status}`);
      }

      console.log(`[ComprehensiveCacheService] ✅ General website cache updated for: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to update general website cache for ${websiteId}:`, error);
      // Fallback: try to update directly
      await this.updateWebsiteCacheDirect(websiteId);
    }
  }

  /**
   * Direct cache update fallback
   */
  private async updateWebsiteCacheDirect(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Direct cache update for website: ${websiteId}`);

      // Get website domain
      const websiteData = await this.queryFirst<{ domain: string }>('SELECT domain FROM websites WHERE website_id = ?', [websiteId]);
      if (!websiteData) {
        console.error(`[ComprehensiveCacheService] Website ${websiteId} not found`);
        return;
      }

      // Get active tests with variants
      const testsWithVariants = await this.query<any>(
        `SELECT 
          w.domain, 
          t.test_id, t.page_path, t.name, t.traffic_percentage, t.status, 
          t.test_type, t.variants_amount, t.created_at, t.full_url, t.frozen,
          tv.variant_id, tv.page_path as variant_page_path
        FROM websites w
        LEFT JOIN tests t ON w.website_id = t.website_id AND t.status IN ('active', 'in progress') AND (t.is_deleted = 0 OR t.is_deleted IS NULL)
        LEFT JOIN test_variants tv ON t.test_id = tv.test_id
        WHERE w.website_id = ?
        ORDER BY t.test_id`,
        [websiteId]
      );

      const rawDomain = websiteData.domain;
      const normalizedDomain = rawDomain.startsWith('www.') ? rawDomain.substring(4) : rawDomain;

      // Build cache payload
      const testsMapping: { [page_path: string]: any } = {};
      const testGroups = new Map<string, any>();

      testsWithVariants.forEach((row) => {
        if (!row.test_id) return; // Skip if no test data

        if (!testGroups.has(row.test_id)) {
          testGroups.set(row.test_id, {
            test_id: row.test_id,
            website_id: websiteId,
            page_path: row.page_path || '',
            name: row.name || '',
            traffic_percentage: row.traffic_percentage || 100,
            status: row.status || '',
            test_type: row.test_type || '',
            variants_amount: row.variants_amount || 0,
            created_at: row.created_at,
            full_url: row.full_url || '',
            frozen: row.frozen,
            variants: [],
          });
        }

        if (row.variant_id) {
          const test = testGroups.get(row.test_id);
          if (test) {
            test.variants.push({
              variant_id: row.variant_id,
              page_path: row.variant_page_path || '',
            });
          }
        }
      });

      // Build tests mapping
      testGroups.forEach((test) => {
        testsMapping[test.page_path] = test;
      });

      // Build cache payload
      const payload = {
        website_id: websiteId,
        domain: normalizedDomain,
        domains: [normalizedDomain],
        tests: testsMapping,
      };

      // Cache operations
      const cacheOperations = [
        this.env.exredis.put(`cached_data:${websiteId}:tests`, JSON.stringify(payload), { expirationTtl: 7200 }),
        this.env.exredis.put(`cached_data:${websiteId}:domains`, JSON.stringify([normalizedDomain]), { expirationTtl: 86400 }),
      ];

      // Add test paths cache if there are tests
      if (Object.keys(testsMapping).length > 0) {
        const flattenedTests: { [key: string]: any } = {};
        Object.keys(testsMapping).forEach((path) => {
          flattenedTests[path] = {
            test_id: testsMapping[path].test_id,
            variants: testsMapping[path].variants,
          };
        });
        cacheOperations.push(this.env.exredis.put(`cached_data:${websiteId}:test_paths`, JSON.stringify(flattenedTests), { expirationTtl: 7200 }));
      }

      await Promise.all(cacheOperations);
      console.log(`[ComprehensiveCacheService] ✅ Direct cache update completed for website ${websiteId}`);

    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Direct cache update failed for website ${websiteId}:`, error);
    }
  }

  /**
   * Warm up caches using CacheWarmingService
   */
  private async warmCaches(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Warming caches for website: ${websiteId}`);

      const { CacheWarmingService } = await import('./cacheWarmingService');
      const cacheWarmingService = new CacheWarmingService(this.env);
      await cacheWarmingService.warmWebsiteCache(websiteId);

      console.log(`[ComprehensiveCacheService] ✅ Caches warmed for website: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to warm caches for website ${websiteId}:`, error);
    }
  }

  /**
   * Clear "no tests" cache for a website
   */
  private async clearNoTestsCache(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Clearing "no tests" cache for website: ${websiteId}`);

      const noTestsCacheKey = `no_tests:${websiteId}`;
      await this.env.exredis.delete(noTestsCacheKey);

      console.log(`[ComprehensiveCacheService] ✅ "No tests" cache cleared for website: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to clear "no tests" cache for website ${websiteId}:`, error);
    }
  }

  /**
   * Update test paths cache for a website
   */
  private async updateTestPathsCache(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Updating test paths cache for website: ${websiteId}`);

      // Get all active test paths for this website
      const activeTests = await this.query<any>(
        'SELECT test_id, page_path FROM tests WHERE website_id = ? AND status IN (?, ?) AND (is_deleted = 0 OR is_deleted IS NULL)',
        [websiteId, 'active', 'in progress']
      );

      const testPaths = activeTests.map(test => test.page_path).filter(Boolean);

      // Cache the test paths index
      await this.env.exredis.put(
        `test_paths_index:${websiteId}`,
        JSON.stringify(testPaths),
        { expirationTtl: 3600 }
      );

      console.log(`[ComprehensiveCacheService] ✅ Test paths cache updated for website: ${websiteId} (${testPaths.length} paths)`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to update test paths cache for website ${websiteId}:`, error);
    }
  }

  /**
   * Cache "no tests" state if no active tests remain
   */
  private async cacheNoTestsStateIfNeeded(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Checking if "no tests" state should be cached for website: ${websiteId}`);

      // Check if there are any active tests for this website
      const activeTestsCount = await this.queryFirst<{ count: number }>(
        'SELECT COUNT(*) as count FROM tests WHERE website_id = ? AND status IN (?, ?) AND (is_deleted = 0 OR is_deleted IS NULL)',
        [websiteId, 'active', 'in progress']
      );

      if (activeTestsCount && activeTestsCount.count === 0) {
        // No active tests, cache "no tests" state
        const noTestsCacheKey = `no_tests:${websiteId}`;
        await this.env.exredis.put(noTestsCacheKey, 'true', { expirationTtl: 1800 }); // 30 minutes

        console.log(`[ComprehensiveCacheService] ✅ "No tests" state cached for website: ${websiteId}`);
      } else {
        console.log(`[ComprehensiveCacheService] Website ${websiteId} still has active tests, not caching "no tests" state`);
      }
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to cache "no tests" state for website ${websiteId}:`, error);
    }
  }

  /**
   * Get worker base URL for internal requests
   */
  private getWorkerBaseUrl(): string {
    // This should match your worker's URL
    return 'https://go.splithub.io';
  }

  /**
   * Refresh all caches for a website (general purpose method)
   */
  async refreshAllCachesForWebsite(websiteId: string): Promise<void> {
    console.log(`[ComprehensiveCacheService] Starting complete cache refresh for website: ${websiteId}`);

    try {
      // Run all cache update operations
      await Promise.all([
        this.invalidateSplitCache(websiteId),
        this.updateTestCache(websiteId),
        this.updateDomainBlockingCache(),
        this.updateWebsiteCache(websiteId),
        this.warmCaches(websiteId),
        this.clearNoTestsCache(websiteId),
        this.updateTestPathsCache(websiteId),
      ]);

      console.log(`[ComprehensiveCacheService] ✅ Complete website cache refresh completed for: ${websiteId}`);

    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Error during comprehensive website cache refresh for ${websiteId}:`, error);
      throw error;
    }
  }

  /**
   * FIX: Remove domain block if it exists (for test activation)
   */
  private async removeDomainBlockIfExists(websiteId: string): Promise<void> {
    try {
      console.log(`[ComprehensiveCacheService] Checking and removing domain block for website: ${websiteId}`);

      const { DomainBlockingService } = await import('./scheduler/domainBlockingService');
      const domainBlockingService = new DomainBlockingService(this.env);
      await domainBlockingService.removeDomainBlock(websiteId);

      console.log(`[ComprehensiveCacheService] ✅ Domain block removed (if existed) for website: ${websiteId}`);
    } catch (error) {
      console.error(`[ComprehensiveCacheService] ❌ Failed to remove domain block for website ${websiteId}:`, error);
      // Don't throw here - this is not critical for cache refresh
    }
  }
}
