import { Env } from '../src/types';
import { applyMiddleware, corsMiddleware, errorHandlerMiddleware, methodMiddleware, authMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { validateRequiredFields } from '../src/utils/validationUtils';
import { SplitCacheService } from '../src/services/splitCacheService';

interface CacheInvalidationRequest {
  website_id: string;
  domain?: string;
}

interface CacheStatsRequest {
  website_id: string;
}

/**
 * Invalidate split cache for a website or specific domain
 */
export const handleCacheInvalidation = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    const body = await request.json() as CacheInvalidationRequest;
    
    const validation = validateRequiredFields<CacheInvalidationRequest>(
      body,
      ['website_id'],
      'Cache invalidation request'
    );
    if (!validation.isValid) {
      return validation.response!;
    }

    const splitCacheService = new SplitCacheService(env);

    if (body.domain) {
      // Invalidate cache for specific domain
      await splitCacheService.invalidateDomainCache(body.website_id, body.domain);
      return successResponse({
        message: `Cache invalidated for domain ${body.domain} under website ${body.website_id}`
      });
    } else {
      // Invalidate all cache for website
      await splitCacheService.invalidateWebsiteCache(body.website_id);
      return successResponse({
        message: `All cache invalidated for website ${body.website_id}`
      });
    }
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['POST']),
  errorHandlerMiddleware
);

/**
 * Get cache statistics for a website
 */
export const handleCacheStats = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    const body = await request.json() as CacheStatsRequest;
    
    const validation = validateRequiredFields<CacheStatsRequest>(
      body,
      ['website_id'],
      'Cache stats request'
    );
    if (!validation.isValid) {
      return validation.response!;
    }

    const splitCacheService = new SplitCacheService(env);
    const stats = await splitCacheService.getCacheStats(body.website_id);
    
    return successResponse(stats);
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['POST']),
  errorHandlerMiddleware
);

/**
 * Get all cache entries (for debugging)
 */
export const handleCacheDebug = applyMiddleware(
  async (_request: Request, env: Env): Promise<Response> => {
    const splitCacheService = new SplitCacheService(env);
    const allEntries = await splitCacheService.getAllCacheEntries();
    
    return successResponse(allEntries);
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['GET']),
  errorHandlerMiddleware
);

/**
 * Manual cache cleanup
 */
export const handleCacheCleanup = applyMiddleware(
  async (_request: Request, env: Env): Promise<Response> => {
    const splitCacheService = new SplitCacheService(env);
    await splitCacheService.cleanupExpiredEntries();
    
    return successResponse({
      message: 'Cache cleanup completed'
    });
  },
  corsMiddleware,
  authMiddleware,
  methodMiddleware(['POST']),
  errorHandlerMiddleware
);