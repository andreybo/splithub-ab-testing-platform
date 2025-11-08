// routes/comprehensiveCache.ts

import { Env } from '../src/types';
import { applyMiddleware, corsMiddleware, authMiddleware, methodMiddleware, errorHandlerMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { validateRequiredFields } from '../src/utils/validationUtils';

interface CacheRefreshRequest {
  test_id?: string;
  website_id?: string;
  action: 'test_activation' | 'test_deactivation' | 'website_refresh' | 'full_refresh';
}

/**
 * Handle comprehensive cache refresh requests
 * This endpoint allows UI to trigger cache updates for test activation/deactivation
 */
export const handleComprehensiveCacheRefresh = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    console.log('[ComprehensiveCache] Cache refresh request received');

    try {
      const body = await request.json() as CacheRefreshRequest;

      const validation = validateRequiredFields<CacheRefreshRequest>(
        body,
        ['action'],
        'Cache refresh request'
      );

      if (!validation.isValid) {
        return validation.response!;
      }

      const { ComprehensiveCacheService } = await import('../src/services/comprehensiveCacheService');
      const comprehensiveCacheService = new ComprehensiveCacheService(env);

      let result: any = {};
      const startTime = Date.now();

      switch (body.action) {
        case 'test_activation':
          if (!body.test_id) {
            return errorResponse(
              StatusCodes.BAD_REQUEST,
              ErrorCodes.VALIDATION_ERROR,
              'test_id is required for test_activation action'
            );
          }

          console.log(`[ComprehensiveCache] Refreshing all caches for test activation: ${body.test_id}`);
          await comprehensiveCacheService.refreshAllCachesForTestActivation(body.test_id);
          result = {
            action: 'test_activation',
            test_id: body.test_id,
            message: 'All caches refreshed for test activation'
          };
          break;

        case 'test_deactivation':
          if (!body.test_id) {
            return errorResponse(
              StatusCodes.BAD_REQUEST,
              ErrorCodes.VALIDATION_ERROR,
              'test_id is required for test_deactivation action'
            );
          }

          console.log(`[ComprehensiveCache] Refreshing all caches for test deactivation: ${body.test_id}`);
          await comprehensiveCacheService.refreshAllCachesForTestDeactivation(body.test_id);
          result = {
            action: 'test_deactivation',
            test_id: body.test_id,
            message: 'All caches refreshed for test deactivation'
          };
          break;

        case 'website_refresh':
          if (!body.website_id) {
            return errorResponse(
              StatusCodes.BAD_REQUEST,
              ErrorCodes.VALIDATION_ERROR,
              'website_id is required for website_refresh action'
            );
          }

          console.log(`[ComprehensiveCache] Refreshing all caches for website: ${body.website_id}`);
          await comprehensiveCacheService.refreshAllCachesForWebsite(body.website_id);
          result = {
            action: 'website_refresh',
            website_id: body.website_id,
            message: 'All caches refreshed for website'
          };
          break;

        case 'full_refresh':
          console.log(`[ComprehensiveCache] Full cache refresh requested`);

          // Get all websites and refresh their caches
          const { DatabaseService } = await import('../src/services/databaseService');
          const dbService = new DatabaseService(env);

          const websites = await dbService.query<{ website_id: string; domain: string }>(
            'SELECT website_id, domain FROM websites ORDER BY website_id'
          );

          console.log(`[ComprehensiveCache] Found ${websites.length} websites to refresh`);

          let successCount = 0;
          let errorCount = 0;

          for (const website of websites) {
            try {
              await comprehensiveCacheService.refreshAllCachesForWebsite(website.website_id);
              successCount++;
              console.log(`[ComprehensiveCache] ✅ Website ${website.website_id} (${website.domain}) cache refreshed`);
            } catch (error) {
              errorCount++;
              console.error(`[ComprehensiveCache] ❌ Failed to refresh cache for website ${website.website_id}:`, error);
            }
          }

          result = {
            action: 'full_refresh',
            total_websites: websites.length,
            successful_refreshes: successCount,
            failed_refreshes: errorCount,
            message: `Full cache refresh completed: ${successCount}/${websites.length} websites updated`
          };
          break;

        default:
          return errorResponse(
            StatusCodes.BAD_REQUEST,
            ErrorCodes.VALIDATION_ERROR,
            `Invalid action: ${body.action}. Supported actions: test_activation, test_deactivation, website_refresh, full_refresh`
          );
      }

      const duration = Date.now() - startTime;

      console.log(`[ComprehensiveCache] Cache refresh completed in ${duration}ms`);

      return successResponse({
        ...result,
        duration_ms: duration,
        timestamp: new Date().toISOString(),
        status: 'success'
      });

    } catch (error) {
      console.error('[ComprehensiveCache] Cache refresh failed:', error);

      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Cache refresh failed',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['POST']),
  errorHandlerMiddleware
);

/**
 * Handle cache status check requests
 * This endpoint provides information about current cache state
 */
export const handleCacheStatusCheck = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    console.log('[ComprehensiveCache] Cache status check request received');

    try {
      const url = new URL(request.url);
      const websiteId = url.searchParams.get('website_id');
      const testId = url.searchParams.get('test_id');

      const { DatabaseService } = await import('../src/services/databaseService');
      const dbService = new DatabaseService(env);

      const result: any = {
        timestamp: new Date().toISOString(),
        cache_status: {}
      };

      if (websiteId) {
        // Check cache status for a specific website
        console.log(`[ComprehensiveCache] Checking cache status for website: ${websiteId}`);

        try {
          // Check if website exists
          const website = await dbService.queryFirst<{ website_id: string; domain: string }>(
            'SELECT website_id, domain FROM websites WHERE website_id = ?',
            [websiteId]
          );

          if (!website) {
            return errorResponse(
              StatusCodes.NOT_FOUND,
              ErrorCodes.RESOURCE_NOT_FOUND,
              `Website not found: ${websiteId}`
            );
          }

          // Check various cache keys
          const cacheKeys = {
            split_cache: `split_cache:${websiteId}`,
            test_cache: `cached_data:${websiteId}:tests`,
            test_paths: `cached_data:${websiteId}:test_paths`,
            domains: `cached_data:${websiteId}:domains`,
            no_tests: `no_tests:${websiteId}`,
            test_paths_index: `test_paths_index:${websiteId}`
          };

          const cacheStatus: any = {};

          for (const [name, key] of Object.entries(cacheKeys)) {
            try {
              const cached = await env.exredis.get(key);
              cacheStatus[name] = {
                exists: !!cached,
                key: key,
                size: cached ? cached.length : 0,
                preview: cached ? cached.substring(0, 100) : null
              };
            } catch (error) {
              cacheStatus[name] = {
                exists: false,
                error: error instanceof Error ? error.message : 'Unknown error'
              };
            }
          }

          // Get active tests count
          const activeTestsCount = await dbService.queryFirst<{ count: number }>(
            'SELECT COUNT(*) as count FROM tests WHERE website_id = ? AND status IN (?, ?) AND (is_deleted = 0 OR is_deleted IS NULL)',
            [websiteId, 'active', 'in progress']
          );

          result.website_id = websiteId;
          result.domain = website.domain;
          result.active_tests_count = activeTestsCount?.count || 0;
          result.cache_status = cacheStatus;

        } catch (error) {
          console.error(`[ComprehensiveCache] Error checking cache status for website ${websiteId}:`, error);
          return errorResponse(
            StatusCodes.INTERNAL_SERVER_ERROR,
            ErrorCodes.INTERNAL_ERROR,
            'Failed to check cache status'
          );
        }
      } else if (testId) {
        // Check cache status for a specific test
        console.log(`[ComprehensiveCache] Checking cache status for test: ${testId}`);

        try {
          const test = await dbService.queryFirst<{ test_id: string; website_id: string; status: string; name: string }>(
            'SELECT test_id, website_id, status, name FROM tests WHERE test_id = ?',
            [testId]
          );

          if (!test) {
            return errorResponse(
              StatusCodes.NOT_FOUND,
              ErrorCodes.RESOURCE_NOT_FOUND,
              `Test not found: ${testId}`
            );
          }

          // Check cache keys related to this test's website
          const cacheKeys = {
            split_cache: `split_cache:${test.website_id}`,
            test_cache: `cached_data:${test.website_id}:tests`,
            test_paths: `cached_data:${test.website_id}:test_paths`,
            no_tests: `no_tests:${test.website_id}`
          };

          const cacheStatus: any = {};

          for (const [name, key] of Object.entries(cacheKeys)) {
            try {
              const cached = await env.exredis.get(key);
              cacheStatus[name] = {
                exists: !!cached,
                key: key,
                contains_test: cached ? cached.includes(testId) : false
              };
            } catch (error) {
              cacheStatus[name] = {
                exists: false,
                error: error instanceof Error ? error.message : 'Unknown error'
              };
            }
          }

          result.test_id = testId;
          result.test_name = test.name;
          result.test_status = test.status;
          result.website_id = test.website_id;
          result.cache_status = cacheStatus;

        } catch (error) {
          console.error(`[ComprehensiveCache] Error checking cache status for test ${testId}:`, error);
          return errorResponse(
            StatusCodes.INTERNAL_SERVER_ERROR,
            ErrorCodes.INTERNAL_ERROR,
            'Failed to check test cache status'
          );
        }
      } else {
        // General cache status overview
        console.log(`[ComprehensiveCache] Checking general cache status`);

        try {
          // Get total counts
          const websiteCount = await dbService.queryFirst<{ count: number }>(
            'SELECT COUNT(*) as count FROM websites'
          );

          const activeTestsCount = await dbService.queryFirst<{ count: number }>(
            'SELECT COUNT(*) as count FROM tests WHERE status IN (?, ?) AND (is_deleted = 0 OR is_deleted IS NULL)',
            ['active', 'in progress']
          );

          result.total_websites = websiteCount?.count || 0;
          result.total_active_tests = activeTestsCount?.count || 0;
          result.message = 'Use ?website_id=X or ?test_id=X for detailed cache status';

        } catch (error) {
          console.error(`[ComprehensiveCache] Error checking general cache status:`, error);
          return errorResponse(
            StatusCodes.INTERNAL_SERVER_ERROR,
            ErrorCodes.INTERNAL_ERROR,
            'Failed to check general cache status'
          );
        }
      }

      return successResponse(result);

    } catch (error) {
      console.error('[ComprehensiveCache] Cache status check failed:', error);

      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Cache status check failed',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['GET']),
  errorHandlerMiddleware
);
