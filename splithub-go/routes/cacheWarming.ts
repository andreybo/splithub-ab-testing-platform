// routes/cacheWarming.ts
import { Env } from '../src/types';
import { applyMiddleware, errorHandlerMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { CacheWarmingService } from '../src/services/cacheWarmingService';

/**
 * Handle cache warming requests (typically called by Cloudflare Cron Triggers)
 */
export const handleCacheWarmingRequest = applyMiddleware(async (request: Request, env: Env): Promise<Response> => {
	console.log('[CacheWarming] Cache warming request received');

	// Verify this is a legitimate cron request
	const cronHeader = request.headers.get('CF-Cron');
	if (!cronHeader) {
		console.warn('[CacheWarming] Request missing CF-Cron header');
		return errorResponse(StatusCodes.UNAUTHORIZED, ErrorCodes.AUTHORIZATION_ERROR, 'Unauthorized: Missing cron header');
	}

	const cacheWarmingService = new CacheWarmingService(env);

	try {
		const startTime = Date.now();

		// Run cache warming operations
		await Promise.all([
			cacheWarmingService.warmPopularWebsiteCaches(),
			cacheWarmingService.preloadFrequentPaths(),
			cacheWarmingService.cleanupOldCaches(),
		]);

		const duration = Date.now() - startTime;

		console.log(`[CacheWarming] Cache warming completed in ${duration}ms`);

		return successResponse({
			message: 'Cache warming completed successfully',
			duration_ms: duration,
			timestamp: new Date().toISOString(),
		});
	} catch (error) {
		console.error('[CacheWarming] Cache warming failed:', error);

		return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, 'Cache warming failed');
	}
}, errorHandlerMiddleware);

/**
 * Handle manual cache warming for specific website
 */
export const handleManualCacheWarmingRequest = applyMiddleware(async (request: Request, env: Env): Promise<Response> => {
	console.log('[CacheWarming] Manual cache warming request received');

	const url = new URL(request.url);
	const websiteId = url.searchParams.get('website_id');

	if (!websiteId) {
		return errorResponse(StatusCodes.BAD_REQUEST, ErrorCodes.VALIDATION_ERROR, 'Missing website_id parameter');
	}

	const cacheWarmingService = new CacheWarmingService(env);

	try {
		const startTime = Date.now();

		await cacheWarmingService.warmWebsiteCache(websiteId);

		const duration = Date.now() - startTime;

		console.log(`[CacheWarming] Manual cache warming completed for ${websiteId} in ${duration}ms`);

		return successResponse({
			message: `Cache warming completed for website ${websiteId}`,
			website_id: websiteId,
			duration_ms: duration,
			timestamp: new Date().toISOString(),
		});
	} catch (error) {
		console.error(`[CacheWarming] Manual cache warming failed for ${websiteId}:`, error);

		return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, `Cache warming failed for website ${websiteId}`);
	}
}, errorHandlerMiddleware);
