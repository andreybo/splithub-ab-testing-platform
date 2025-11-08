// routes/clearAllCache.ts
import { Env } from '../src/types';
import { applyMiddleware, errorHandlerMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';

/**
 * Complete clearing of all cache types for website_id
 * Public endpoint for debugging and emergency cases
 */
export const handleClearAllCacheRequest = applyMiddleware(async (request: Request, env: Env): Promise<Response> => {
  console.log('[ClearAllCache] Starting full cache clear request');

  try {
    const url = new URL(request.url);
    const websiteId = url.pathname.split('/').pop();

    if (!websiteId || websiteId === 'clear-all-cache') {
      return errorResponse(StatusCodes.BAD_REQUEST, ErrorCodes.VALIDATION_ERROR, 'Website ID is required');
    }

    console.log(`[ClearAllCache] Clearing all cache for website: ${websiteId}`);

    // List of all possible caches for this website_id
    const cacheKeys = [
      `cached_data:${websiteId}:tests`,
      `cached_data:${websiteId}:test_paths`,
      `cached_data:${websiteId}:domains`,
      `no_tests:${websiteId}`,
      `domain_blocked:${websiteId}`,
      `valid_paths:${websiteId}`,
      `test_paths_index:${websiteId}`,
      // Split cache keys
      `split:${websiteId}`,
      `split_cache:${websiteId}`,
      // Possible caches with paths
      `test_path:${websiteId}:/`,
      `test_path:${websiteId}:/index.html`,
      `test_path:${websiteId}:/home`,
    ];

    let clearedCount = 0;
    let errorCount = 0;

    // Clear all caches in parallel
    const clearPromises = cacheKeys.map(async (key) => {
      try {
        await env.exredis.delete(key);
        clearedCount++;
        console.log(`[ClearAllCache] Cleared cache key: ${key}`);
      } catch (error) {
        errorCount++;
        console.error(`[ClearAllCache] Failed to clear ${key}:`, error);
      }
    });

    await Promise.all(clearPromises);

    // Additionally clear caches with pattern (if available)
    try {
      // Attempt to clear all caches containing websiteId
      const patternKeys = [
        `*${websiteId}*`,
      ];

      for (const pattern of patternKeys) {
        try {
          // KV doesn't support pattern deletion, but try known combinations
          const additionalKeys = [
            `analytics:${websiteId}`,
            `metrics:${websiteId}`,
            `impression:${websiteId}`,
            `conversion:${websiteId}`,
            `variant:${websiteId}`,
          ];

          const additionalPromises = additionalKeys.map(async (key) => {
            try {
              await env.exredis.delete(key);
              console.log(`[ClearAllCache] Cleared additional cache key: ${key}`);
            } catch (error) {
              // Don't log errors for additional keys
            }
          });

          await Promise.all(additionalPromises);
        } catch (error) {
          console.log(`[ClearAllCache] Pattern clear not supported, skipping`);
        }
      }
    } catch (error) {
      console.log(`[ClearAllCache] Additional cleanup failed:`, error);
    }

    const response = {
      message: 'All cache cleared successfully',
      website_id: websiteId,
      cleared_count: clearedCount,
      error_count: errorCount,
      cleared_keys: cacheKeys,
      timestamp: new Date().toISOString(),
      next_steps: [
        'Cache is now completely cleared',
        'Next request will trigger cache rebuild from database',
        'Domain should not be blocked if active tests exist',
        'Use /update-cache to rebuild cache immediately'
      ]
    };

    console.log(`[ClearAllCache] Completed for ${websiteId}: ${clearedCount} cleared, ${errorCount} errors`);

    return successResponse(response);

  } catch (error) {
    console.error('[ClearAllCache] Clear all cache failed:', error);
    return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, 'Clear all cache failed');
  }
}, errorHandlerMiddleware);
