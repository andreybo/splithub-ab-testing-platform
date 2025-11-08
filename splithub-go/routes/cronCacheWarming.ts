// routes/cronCacheWarming.ts
import { Env } from '../src/types';
import { DatabaseService } from '../src/services/databaseService';
import { TestCacheService } from '../src/services/scheduler/testCacheService';
import { applyMiddleware, errorHandlerMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';

/**
 * Handle scheduled cache warming via Cron Triggers
 * This approach processes websites in smaller chunks to avoid timeouts
 * Now uses the FIXED TestCacheService.updateTestCache() method
 */
export const handleCronCacheWarmingRequest = applyMiddleware(async (request: Request, env: Env): Promise<Response> => {
	console.log('[CronCacheWarming] ===== DETAILED DEBUG START =====');
	console.log('[CronCacheWarming] Scheduled cache warming started');

	try {
		// Verify this is a legitimate cron request
		const cronHeader = request.headers.get('CF-Cron');
		console.log('[CronCacheWarming] CF-Cron header:', cronHeader);

		if (!cronHeader) {
			console.warn('[CronCacheWarming] Request missing CF-Cron header');
			return errorResponse(StatusCodes.UNAUTHORIZED, ErrorCodes.AUTHORIZATION_ERROR, 'Unauthorized: Missing cron header');
		}

		console.log('[CronCacheWarming] Creating DatabaseService...');
		const dbService = new DatabaseService(env);
		console.log('[CronCacheWarming] DatabaseService created successfully');

		console.log('[CronCacheWarming] Creating TestCacheService...');
		const testCacheService = new TestCacheService(env);
		console.log('[CronCacheWarming] TestCacheService created successfully');

		const startTime = Date.now();

		// Get websites that need cache updates (prioritize active ones)
		console.log('[CronCacheWarming] Getting websites list...');
		const websites = await dbService.query<{ website_id: string; domain: string; last_activity?: string }>(
			`SELECT DISTINCT w.website_id, w.domain, 
			 MAX(ae.timestamp) as last_activity
			 FROM websites w
			 LEFT JOIN analytics_events ae ON w.website_id = ae.website_id 
			 WHERE ae.timestamp > datetime('now', '-7 days') OR ae.timestamp IS NULL
			 GROUP BY w.website_id, w.domain
			 ORDER BY last_activity DESC NULLS LAST
			 LIMIT 50`,
		);

		console.log(`[CronCacheWarming] Found ${websites.length} websites to process`);

		// Process websites in smaller batches with timeout protection
		const BATCH_SIZE = 5;
		const MAX_EXECUTION_TIME = 20000; // 20 seconds max
		let processedCount = 0;
		let errorCount = 0;

		for (let i = 0; i < websites.length; i += BATCH_SIZE) {
			// Check execution time
			const elapsedTime = Date.now() - startTime;
			if (elapsedTime > MAX_EXECUTION_TIME) {
				console.warn(`[CronCacheWarming] Stopping due to time limit. Processed ${processedCount} websites.`);
				break;
			}

			const batch = websites.slice(i, i + BATCH_SIZE);

			// Process batch concurrently using the FIXED TestCacheService.updateTestCache
			const batchPromises = batch.map(async (website) => {
				try {
					// Use the FIXED TestCacheService.updateTestCache instead of custom updateWebsiteCache
					console.log(`[CronCacheWarming] Processing website: ${website.website_id}`);
					await testCacheService.updateTestCache(website.website_id);
					console.log(`[CronCacheWarming] Successfully processed website: ${website.website_id}`);
					return { success: true, website_id: website.website_id };
				} catch (error) {
					console.error(`[CronCacheWarming] Error updating cache for ${website.website_id}:`, error);
					return { success: false, website_id: website.website_id, error };
				}
			});

			console.log(`[CronCacheWarming] Processing batch of ${batch.length} websites...`);
			const results = await Promise.allSettled(batchPromises);

			// Count results
			results.forEach((result) => {
				if (result.status === 'fulfilled' && result.value.success) {
					processedCount++;
				} else {
					errorCount++;
				}
			});

			// Small delay between batches
			if (i + BATCH_SIZE < websites.length) {
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
		}

		const duration = Date.now() - startTime;
		console.log(`[CronCacheWarming] Completed in ${duration}ms: ${processedCount} successful, ${errorCount} failed`);

		return successResponse({
			message: 'Cron cache warming completed',
			processed: processedCount,
			errors: errorCount,
			duration_ms: duration,
			timestamp: new Date().toISOString(),
		});

	} catch (error) {
		console.error('[CronCacheWarming] ===== CRITICAL ERROR =====');
		console.error('[CronCacheWarming] Error type:', typeof error);
		console.error('[CronCacheWarming] Error message:', error instanceof Error ? error.message : String(error));
		console.error('[CronCacheWarming] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
		console.error('[CronCacheWarming] Cache warming failed:', error);
		return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, 'Cron cache warming failed');
	}
}, errorHandlerMiddleware);
