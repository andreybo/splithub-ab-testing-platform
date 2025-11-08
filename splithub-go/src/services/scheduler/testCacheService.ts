// src/services/scheduler/testCacheService.ts
import { Env } from '../../types';
import { DatabaseService } from '../databaseService';

/**
 * Service responsible for test cache management and retrieval
 */
export class TestCacheService extends DatabaseService {
  private env: Env;

  constructor(env: Env) {
    super(env);
    this.env = env;
  }

  /**
   * Gets test data for a specific path from cache
   */
  async getCachedTestForPath(websiteId: string, pagePath: string): Promise<any | null> {
    try {
      // First check for exact path match
      const exactCacheKey = `test_path:${websiteId}:${pagePath}`;
      const exactTestData = await this.env.exredis.get(exactCacheKey);

      if (exactTestData) {
        return JSON.parse(exactTestData);
      }

      // If no exact match, check normalized path (without query parameters)
      const normalizedPath = pagePath.split('?')[0];
      if (normalizedPath !== pagePath) {
        const normalizedCacheKey = `test_path:${websiteId}:${normalizedPath}`;
        const normalizedTestData = await this.env.exredis.get(normalizedCacheKey);

        if (normalizedTestData) {
          return JSON.parse(normalizedTestData);
        }
      }

      return null;
    } catch (error) {
      console.error(`[TestCacheService] Error getting cached test for path ${pagePath}:`, error);
      return null;
    }
  }

  /**
   * Gets list of all active paths for a domain from cache
   */
  async getCachedTestPaths(websiteId: string): Promise<string[]> {
    try {
      const pathIndexData = await this.env.exredis.get(`test_paths_index:${websiteId}`);
      if (pathIndexData) {
        return JSON.parse(pathIndexData);
      }
      return [];
    } catch (error) {
      console.error(`[TestCacheService] Error getting cached test paths for website ${websiteId}:`, error);
      return [];
    }
  }

  /**
   * Gets a specific test for a given path (for use in /split endpoint)
   */
  async getTestForPath(websiteId: string, pagePath: string): Promise<any | null> {
    try {
      // First try to get from cache
      const cachedTest = await this.getCachedTestForPath(websiteId, pagePath);
      if (cachedTest) {
        return cachedTest;
      }

      // If not in cache, query database and cache the result
      const normalizedPath = pagePath.split('?')[0];

      // First check for exact path match
      let test = await this.queryFirst<{
        test_id: string;
        page_path: string;
        test_config: string | null;
      }>(
        `SELECT test_id, page_path, test_config
         FROM tests 
         WHERE website_id = ? 
         AND page_path = ?
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
        [websiteId, pagePath]
      );

      // If no exact match, check normalized path
      if (!test && normalizedPath !== pagePath) {
        test = await this.queryFirst<{
          test_id: string;
          page_path: string;
          test_config: string | null;
        }>(
          `SELECT test_id, page_path, test_config
           FROM tests 
           WHERE website_id = ? 
           AND page_path = ?
           AND status IN ('active', 'in progress')
           AND (is_deleted = 0 OR is_deleted IS NULL)
           LIMIT 1`,
          [websiteId, normalizedPath]
        );
      }

      if (test) {
        const testData = {
          test_id: test.test_id,
          page_path: test.page_path,
          test_config: test.test_config ? JSON.parse(test.test_config) : null,
          website_id: websiteId
        };

        // Cache the result
        const cacheKey = `test_path:${websiteId}:${test.page_path}`;
        await this.env.exredis.put(
          cacheKey,
          JSON.stringify(testData),
          { expirationTtl: 3600 }
        );

        return testData;
      }

      return null;
    } catch (error) {
      console.error(`[TestCacheService] Error getting test for path ${pagePath}:`, error);
      return null;
    }
  }

  /**
   * Update test cache for a website - FIXED to match the cache structure expected by AB testing
   */
  async updateTestCache(websiteId: string): Promise<void> {
    try {
      console.log(`[TestCacheService] Updating test cache for website: ${websiteId}`);

      // Get website domain
      const websiteData = await this.queryFirst<{ domain: string }>('SELECT domain FROM websites WHERE website_id = ?', [websiteId]);

      if (!websiteData) {
        throw new Error(`Website ${websiteId} not found`);
      }

      const rawDomain = websiteData.domain;
      const normalizedDomain = rawDomain.startsWith('www.') ? rawDomain.substring(4) : rawDomain;
      const domains = [normalizedDomain];

      // Get active tests with variants in a single optimized query (same as updateCache.ts)
      const testsWithVariants = await this.query<{
        test_id: string;
        page_path: string;
        name: string;
        traffic_percentage: number;
        status: string;
        test_type: string;
        variants_amount: number;
        created_at: string;
        full_url: string;
        frozen?: string;
        variant_id?: string;
        variant_name?: string;
        variant_full_url?: string;
        variant_page_path?: string;
      }>(
        `SELECT 
          t.test_id, t.page_path, t.name, t.traffic_percentage, t.status, 
          t.test_type, t.variants_amount, t.created_at, t.full_url, t.frozen,
          tv.variant_id, tv.name as variant_name, tv.full_url as variant_full_url, tv.page_path as variant_page_path
        FROM tests t
        LEFT JOIN test_variants tv ON t.test_id = tv.test_id
        WHERE t.website_id = ? 
        AND t.status IN ('active', 'in progress')
        AND t.is_deleted = 0
        ORDER BY t.test_id`,
        [websiteId]
      );

      // Build tests mapping using the same structure as updateCache.ts
      const testsMapping: { [page_path: string]: any } = {};
      const testGroups = new Map<string, any>();

      testsWithVariants.forEach((row) => {
        if (!testGroups.has(row.test_id)) {
          testGroups.set(row.test_id, {
            test_id: row.test_id,
            website_id: websiteId,
            page_path: row.page_path,
            name: row.name,
            traffic_percentage: row.traffic_percentage || 100,
            status: row.status,
            test_type: row.test_type,
            variants_amount: row.variants_amount,
            created_at: row.created_at,
            is_deleted: false,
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
              name: row.variant_name || '',
              full_url: row.variant_full_url || '',
              page_path: row.variant_page_path || '',
            });
          }
        }
      });

      // Build tests mapping
      testGroups.forEach((test) => {
        testsMapping[test.page_path] = test;
      });

      console.log(`[TestCacheService] Website ${websiteId} (${normalizedDomain}) has ${testGroups.size} active tests`);

      // Build the payload containing domain information and tests mapping (same as updateCache.ts)
      const payload = {
        website_id: websiteId,
        domain: normalizedDomain,
        domains,
        tests: testsMapping,
      };

      // Parallel cache operations - CREATE THE SAME CACHE STRUCTURE AS updateCache.ts
      const cacheOperations = [
        this.env.exredis.put(`cached_data:${websiteId}:tests`, JSON.stringify(payload), { expirationTtl: 7200 }),
        this.env.exredis.put(`cached_data:${websiteId}:domains`, JSON.stringify(domains), { expirationTtl: 86400 }),
      ];

      // Add flattened test paths cache if there are tests
      if (Object.keys(testsMapping).length > 0) {
        const flattenedTests: { [key: string]: any } = {};
        Object.keys(testsMapping).forEach((path) => {
          flattenedTests[path] = {
            test_id: testsMapping[path].test_id,
            variants: testsMapping[path].variants,
          };
        });
        cacheOperations.push(
          this.env.exredis.put(`cached_data:${websiteId}:test_paths`, JSON.stringify(flattenedTests), { expirationTtl: 7200 })
        );
      }

      // CRITICAL: Create split_cache entries that the middleware expects (same as updateCache.ts)
      domains.forEach((domain) => {
        const splitCacheKey = `split_cache:${websiteId}:${domain}`;
        const hasTests = Object.keys(testsMapping).length > 0;

        const splitCacheData = {
          status: hasTests ? 200 : 403, // 403 when no tests (domain blocked)
          data: hasTests
            ? {
              website_id: websiteId,
              domain: domain,
              tests: testsMapping,
              has_tests: true,
            }
            : {
              website_id: websiteId,
              domain: domain,
              message: 'No active tests found in cache',
              has_tests: false,
            },
          timestamp: Date.now(),
        };

        cacheOperations.push(this.env.exredis.put(splitCacheKey, JSON.stringify(splitCacheData), { expirationTtl: 7200 }));
      });

      // Execute all cache operations in parallel
      await Promise.all(cacheOperations);

      // Also update valid page paths
      const validPaths = Array.from(new Set(testsWithVariants.map(test => test.page_path)));
      await this.updateValidPagePaths(websiteId, validPaths);

      console.log(`[TestCacheService] ✅ Test cache updated for website: ${websiteId} - NOW USING CORRECT CACHE STRUCTURE`);

    } catch (error) {
      console.error(`[TestCacheService] ❌ Error updating cache for website ${websiteId}:`, error);
      throw error;
    }
  }

  /**
   * Updates test cache for all active websites
   */
  async updateAllTestCaches(): Promise<number> {
    console.log('[TestCacheService] Starting periodic test cache update...');

    try {
      // Get all websites with active tests
      const activeWebsites = await this.query<{ website_id: string }>(
        `SELECT DISTINCT t.website_id 
         FROM tests t 
         WHERE t.status IN ('active', 'in progress') 
         AND (t.is_deleted = 0 OR t.is_deleted IS NULL)`
      );

      let updatedCount = 0;

      for (const website of activeWebsites) {
        try {
          await this.updateTestCache(website.website_id);
          updatedCount++;
        } catch (error) {
          console.error(`[TestCacheService] Error updating cache for website ${website.website_id}:`, error);
        }
      }

      console.log(`[TestCacheService] Updated test cache for ${updatedCount} websites`);
      return updatedCount;

    } catch (error) {
      console.error('[TestCacheService] Error in updateAllTestCaches:', error);
      throw error;
    }
  }

  /**
   * Updates list of valid page paths for quick validation
   */
  private async updateValidPagePaths(websiteId: string, validPaths: string[]): Promise<void> {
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
}
