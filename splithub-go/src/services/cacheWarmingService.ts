// src/services/cacheWarmingService.ts
import { Env } from '../types';
import { DatabaseService } from './databaseService';

/**
 * Service for warming up caches to reduce cold start latency
 */
export class CacheWarmingService extends DatabaseService {
	private env: Env;

	constructor(env: Env) {
		super(env);
		this.env = env;
	}

	/**
	 * Warm up cache for websites with high traffic
	 */
	async warmPopularWebsiteCaches(): Promise<void> {
		try {
			console.log('[CacheWarming] Starting cache warming for popular websites');

			// Get websites with recent activity (last 24 hours)
			const popularWebsites = await this.query<{
				website_id: string;
				request_count: number;
			}>(
				`SELECT website_id, COUNT(*) as request_count
         FROM analytics_events 
         WHERE timestamp > datetime('now', '-24 hours')
         AND event_type = 'impression'
         GROUP BY website_id
         HAVING request_count > 10
         ORDER BY request_count DESC
         LIMIT 50`,
			);

			console.log(`[CacheWarming] Found ${popularWebsites.length} popular websites to warm`);

			// Warm cache for each popular website
			for (const website of popularWebsites) {
				await this.warmWebsiteCache(website.website_id);

				// Small delay to avoid overwhelming the system
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			console.log('[CacheWarming] Cache warming completed');
		} catch (error) {
			console.error('[CacheWarming] Error during cache warming:', error);
		}
	}

	/**
	 * Warm cache for a specific website
	 */
	async warmWebsiteCache(websiteId: string): Promise<void> {
		try {
			// Get active tests for this website
			const activeTests = await this.query<{
				test_id: string;
				page_path: string;
				status: string;
			}>(
				`SELECT test_id, page_path, status
         FROM tests 
         WHERE website_id = ? 
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)`,
				[websiteId],
			);

			if (activeTests.length === 0) {
				// Cache "no tests" response
				const noTestsCacheKey = `no_tests:${websiteId}`;
				await this.env.exredis.put(noTestsCacheKey, 'true', { expirationTtl: 1800 });
				console.log(`[CacheWarming] Cached "no tests" for website: ${websiteId}`);
				return;
			}

			// Get website domains
			const domains = await this.query<{ domain: string }>(`SELECT DISTINCT domain FROM websites WHERE website_id = ?`, [websiteId]);

			// Warm split cache for each domain
			for (const domain of domains) {
				const cacheKey = `split_cache:${websiteId}:${domain.domain}`;

				// Create a minimal cache entry indicating tests are available
				const cacheData = {
					status: 200,
					data: { test_paths: activeTests.map((t) => t.page_path) },
					timestamp: Date.now(),
				};

				await this.env.exredis.put(cacheKey, JSON.stringify(cacheData), { expirationTtl: 300 });
			}

			console.log(`[CacheWarming] Warmed cache for website: ${websiteId} (${activeTests.length} tests, ${domains.length} domains)`);
		} catch (error) {
			console.error(`[CacheWarming] Error warming cache for website ${websiteId}:`, error);
		}
	}

	/**
	 * Preload test data for frequently accessed paths
	 */
	async preloadFrequentPaths(): Promise<void> {
		try {
			console.log('[CacheWarming] Preloading frequent paths');

			// Get most frequently accessed paths in the last 24 hours
			const frequentPaths = await this.query<{
				website_id: string;
				page_path: string;
				access_count: number;
			}>(
				`SELECT website_id, page_path, COUNT(*) as access_count
         FROM analytics_events 
         WHERE timestamp > datetime('now', '-24 hours')
         AND event_type = 'impression'
         AND page_path IS NOT NULL
         GROUP BY website_id, page_path
         HAVING access_count > 5
         ORDER BY access_count DESC
         LIMIT 100`,
			);

			console.log(`[CacheWarming] Found ${frequentPaths.length} frequent paths to preload`);

			// Preload each frequent path
			for (const pathData of frequentPaths) {
				await this.preloadPathCache(pathData.website_id, pathData.page_path);

				// Small delay to avoid overwhelming the system
				await new Promise((resolve) => setTimeout(resolve, 50));
			}

			console.log('[CacheWarming] Path preloading completed');
		} catch (error) {
			console.error('[CacheWarming] Error during path preloading:', error);
		}
	}

	/**
	 * Preload cache for a specific path
	 */
	private async preloadPathCache(websiteId: string, pagePath: string): Promise<void> {
		try {
			// Check if test exists for this path
			const test = await this.queryFirst<{
				test_id: string;
				page_path: string;
				status: string;
			}>(
				`SELECT test_id, page_path, status
         FROM tests 
         WHERE website_id = ? 
         AND page_path = ?
         AND status IN ('active', 'in progress')
         AND (is_deleted = 0 OR is_deleted IS NULL)
         LIMIT 1`,
				[websiteId, pagePath],
			);

			const cacheKey = `test_path:${websiteId}:${pagePath}`;

			if (test) {
				// Cache the test data
				const testData = {
					test_id: test.test_id,
					page_path: test.page_path,
					status: test.status,
					website_id: websiteId,
				};

				await this.env.exredis.put(cacheKey, JSON.stringify(testData), { expirationTtl: 3600 });
			} else {
				// Cache "no test" for this path
				await this.env.exredis.put(cacheKey, JSON.stringify({ no_test: true }), { expirationTtl: 1800 });
			}
		} catch (error) {
			console.error(`[CacheWarming] Error preloading path ${pagePath} for website ${websiteId}:`, error);
		}
	}

	/**
	 * Clean up old cache entries to prevent memory bloat
	 */
	async cleanupOldCaches(): Promise<void> {
		try {
			console.log('[CacheWarming] Starting cache cleanup');

			// This would require Redis SCAN functionality which might not be available
			// in Cloudflare KV. For now, we rely on TTL expiration.

			console.log('[CacheWarming] Cache cleanup relies on TTL expiration');
		} catch (error) {
			console.error('[CacheWarming] Error during cache cleanup:', error);
		}
	}
}
