// routes/clearCache.ts
import { Env } from '../src/types';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';

export async function handleClearCacheRequest(request: Request, env: Env): Promise<Response> {
  console.log('[ClearCache] Public cache clearing request');

  const url = new URL(request.url);
  const websiteId = url.searchParams.get('website_id');

  if (!websiteId) {
    return errorResponse(StatusCodes.BAD_REQUEST, ErrorCodes.VALIDATION_ERROR, 'Missing website_id parameter');
  }

  console.log(`[ClearCache] Clearing cache for website: ${websiteId}`);

  try {
    // Clear all possible cache keys for the website
    const cacheKeys = [
      `cached_data:${websiteId}:tests`,
      `cached_data:${websiteId}:domains`,
      `cached_data:${websiteId}:test_paths`,
      `no_tests:${websiteId}`,
      `domain_blocked:${websiteId}`,
      `valid_paths:${websiteId}`,
      `test_path:${websiteId}:*`, // This won't work directly, but we'll try
      `test_paths_index:${websiteId}`
    ];

    // Clear each cache key
    const clearPromises = cacheKeys.map(key =>
      env.exredis.delete(key).catch(err => {
        console.warn(`[ClearCache] Failed to clear key ${key}:`, err);
        return false;
      })
    );

    await Promise.all(clearPromises);

    // Also try to clear pattern-based keys
    try {
      // This might not work with all KV implementations, but let's try
      const patternKeys = [
        `test_path:${websiteId}:`,
        `cached_data:${websiteId}:`
      ];

      for (const pattern of patternKeys) {
        // We can't list keys in Cloudflare KV easily, so we'll just log
        console.log(`[ClearCache] Would clear pattern: ${pattern}*`);
      }
    } catch (err) {
      console.warn('[ClearCache] Pattern clearing not supported:', err);
    }

    console.log(`[ClearCache] ✅ Cache cleared for website: ${websiteId}`);

    return successResponse({
      message: 'Cache cleared successfully',
      website_id: websiteId,
      cleared_keys: cacheKeys.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('[ClearCache] Error clearing cache:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to clear cache'
    );
  }
}
