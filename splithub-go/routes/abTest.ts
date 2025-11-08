import { Env } from '../src/types';
import { Test, TestVariant } from '../src/models';
import { applyMiddleware, publicCorsMiddleware, errorHandlerMiddleware, methodMiddleware, splitCacheMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { validateRequiredFields } from '../src/utils/validationUtils';
import { extractBaseDomain, normalizePath, createExperimentUrl, validateReferrer } from '../src/utils/urlUtils';
import { extractUserData } from '../src/utils/userAgentUtils';
import { TestService } from '../src/services/testService';
import { ImpressionBlockingService } from '../src/services/impressionBlockingService';
import { AnalyticsEngineService } from '../src/services/analyticsEngineService';

interface ActiveTest extends Test {
	variants: TestVariant[];
	frozen?: string;
}

interface AbTestRequest {
	page_path: string;
	utm_params?: Record<string, string>;
	force_test?: boolean;
}

// Entry point for Cloudflare Worker
export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		console.log('AB Test Worker: Fetch event triggered');
		return handleAbTestRequest(request, env);
	},
};

export const handleAbTestRequest = applyMiddleware(
	async (request: Request, env: Env): Promise<Response> => {
		console.log('Handling AB test request...');

		const url = new URL(request.url);
		const segments = url.pathname.split('/').filter(Boolean);
		console.log('URL segments:', segments);

		if (segments.length < 2) {
			console.warn('Invalid URL structure:', segments);
			return errorResponse(StatusCodes.BAD_REQUEST, ErrorCodes.VALIDATION_ERROR, 'Invalid URL structure');
		}

		const websiteId = segments[1];
		console.log('Website ID:', websiteId);

		// EARLY CHECK: block only if cache exists and is empty
		const quickTestCheck = await env.exredis.get(`cached_data:${websiteId}:tests`);
		if (quickTestCheck) {
			// Cache exists, check its contents
			try {
				const cacheData = JSON.parse(quickTestCheck);
				if (!cacheData.tests || Object.keys(cacheData.tests).length === 0) {
					// FIX: Additional check - domain may have been recently blocked
					// Check 'no tests' cache for confirmation
					const noTestsCache = await env.exredis.get(`no_tests:${websiteId}`);
					if (noTestsCache) {
						console.log(`[EarlyBlocking] Confirmed no tests for website ${websiteId} via no_tests cache`);
						return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, 'Domain blocked: No active tests');
					}

					// If 'no tests' cache is missing, this may be a race condition - continue check
					console.log(`[EarlyBlocking] Empty cache found for website ${websiteId} but no no_tests cache, continuing with full check`);
				} else {
					// If there are any tests at all, continue processing
					console.log(`[EarlyBlocking] Found ${Object.keys(cacheData.tests).length} test paths for website ${websiteId}, continuing...`);
				}
			} catch (e) {
				// Corrupted cache, continue normal processing instead of blocking
				console.log(`[EarlyBlocking] Corrupted cache for website ${websiteId}, continuing with DB check:`, e);
			}
		} else {
			// No cache - continue normal processing via database
			console.log(`[EarlyBlocking] No cache found for website ${websiteId}, continuing with DB check`);
		} const refererValidation = validateReferrer(request);
		console.log('Referer validation result:', refererValidation);

		if (!refererValidation.valid) {
			console.warn('Referer validation failed:', refererValidation.error);
			return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, refererValidation.error || 'Invalid referer');
		}

		const baseDomain = refererValidation.domain!;
		console.log('Base domain extracted:', baseDomain);

		const testService = new TestService(env);
		const impressionBlockingService = new ImpressionBlockingService(env);
		const analyticsEngineService = new AnalyticsEngineService(env);

		const body = (await request.json()) as AbTestRequest;
		console.log('Request body parsed:', body);

		const validation = validateRequiredFields<AbTestRequest>(body, ['page_path'], 'AB test request');
		if (!validation.isValid) {
			return validation.response!;
		}

		// FAST DOMAIN BLOCKING CHECK (with correct page_path)
		const domainBlocking = await impressionBlockingService.shouldBlockImpression(websiteId, body.page_path, false, false);
		if (domainBlocking.shouldBlock) {
			console.warn(`Domain blocked for website ${websiteId}:`, domainBlocking.reason);
			return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, `Domain blocked: ${domainBlocking.reason}`);
		}

		// Check "no active tests" cache for fast response
		const noTestsCacheKey = `no_tests:${websiteId}`;
		const noTestsCache = await env.exredis.get(noTestsCacheKey);
		if (noTestsCache) {
			console.log(`Cache hit: No active tests for website ${websiteId}`);
			return successResponse({ test_paths: [] });
		}

		const cachePayload = await testService.getCachedTestData(websiteId);
		if (!cachePayload || !cachePayload.domains || !cachePayload.tests) {
			console.warn(`No cached data for website_id: ${websiteId}.`);

			// Cache absence of tests for 5 minutes
			await env.exredis.put(noTestsCacheKey, 'true', { expirationTtl: 300 });

			return successResponse({ test_paths: [] });
		}
		const { domains, tests } = cachePayload;

		// Debug: log available tests for this website
		console.log(
			`Server: Available tests for website ${websiteId}:`,
			Object.keys(tests).map((path) => `${path} -> ${tests[path].test_id}`),
		);
		console.log(`Server: Looking for test matching page_path: ${body.page_path}`);

		// Detailed debug for each test
		console.log('=== DETAILED TEST DEBUG ===');
		for (const [testPath, testData] of Object.entries(tests)) {
			console.log(`Test path key: "${testPath}" -> Test ID: ${testData.test_id}`);
			console.log(`  Test page_path: "${testData.page_path}"`);
			console.log(`  Test name: "${testData.name}"`);
			console.log(`  Test type: "${testData.test_type}"`);
			console.log(`  Test status: ${testData.status}`);
			console.log(`  Traffic percentage: ${testData.traffic_percentage}%`);
			console.log(`  Variants amount setting: ${testData.variants_amount}`);
			console.log(`  Actual variants count: ${testData.variants?.length || 0}`);
			if (testData.variants) {
				testData.variants.forEach((v, i) => {
					console.log(`    Variant ${i + 1}: ${v.variant_id} -> "${v.page_path}"`);
				});
			}
			console.log('---');
		}
		console.log('=== END TEST DEBUG ===');

		if (!domains.includes(baseDomain)) {
			console.warn('Referer domain is not allowed:', baseDomain);
			return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, 'Referer domain is not allowed');
		}

		// Optimized check for active tests - avoid full iteration when possible
		// Only needed when we have a valid domain but need to check test status
		const hasActiveTests = Object.values(tests).some((test) => test.status === 'active' || test.status === 'in progress');

		if (!hasActiveTests) {
			console.warn('Domain has no active tests:', baseDomain);
			return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, 'Test inactive for this domain');
		}

		const urlParams = url.searchParams;
		const isTestMode = urlParams.get('splithub') === 'test';

		// FIXED LOGIC: Use page_path from request body, not from referer
		const requestedPagePath = body.page_path;
		console.log(`Server: Requested page path from body: "${requestedPagePath}"`);
		console.log(`Server: Looking for test matching this exact page path`);

		// Look for test specifically for this page
		let activeTest = tests[requestedPagePath];

		if (!activeTest) {
			// Try also with normalized path variants
			const normalizedPath = normalizePath(requestedPagePath, false);
			const normalizedPathWithQuery = normalizePath(requestedPagePath, true);

			console.log(`Server: Trying normalized paths - NoQuery: "${normalizedPath}", WithQuery: "${normalizedPathWithQuery}"`);

			activeTest = tests[normalizedPath] || tests[normalizedPathWithQuery];

			if (activeTest) {
				console.log(`Server: ✅ Found test via normalized path: ${activeTest.test_id}`);
			}
		} else {
			console.log(`Server: ✅ Found test via direct path match: ${activeTest.test_id}`);
		}

		// If test not found for specific page, don't search in other tests
		if (!activeTest) {
			console.log(`Server: No test found for page path: "${requestedPagePath}"`);
			return successResponse({ test_paths: [] });
		}

		// Check that found test is active
		if (activeTest.status !== 'active' && activeTest.status !== 'in progress') {
			console.log(`Server: Found test ${activeTest.test_id} but it's not active (status: ${activeTest.status})`);
			return successResponse({ test_paths: [] });
		}

		// Return early if no active test found after all checks
		if (!activeTest) {
			console.warn('Server: No active test found for path:', requestedPagePath);
			return successResponse({ test_paths: [] });
		}

		console.log(`Server: Found active test ${activeTest.test_id} for path: ${requestedPagePath}, test page_path: ${activeTest.page_path}`);
		console.log(
			`Server: Test settings - name: "${activeTest.name}", traffic: ${activeTest.traffic_percentage}%, variants_amount: ${activeTest.variants_amount}, actual variants: ${activeTest.variants?.length || 0}`,
		);

		const uniqueId = crypto.randomUUID();
		if (activeTest.frozen) {
			console.log('Server: Test is frozen. Redirecting to frozen URL:', activeTest.frozen);
			return Response.redirect(activeTest.frozen, 302);
		}

		const userData = extractUserData(request, body.utm_params);
		console.log('Server: User data collected successfully');

		// Check targeting rules before showing test
		if (!isTestMode) {
			const targetingResult = await testService.shouldShowTest(activeTest.test_id, {
				current_url: request.url || '',
				page_path: requestedPagePath,
				url_parameters: body.utm_params || {},
				device_type: userData.device || 'unknown',
				browser: userData.browser || 'unknown',
				operating_system: userData.os || 'unknown',
				browser_language: userData.language || 'unknown',
				country: userData.country || 'unknown',
				region: userData.region || 'unknown',
				city: userData.city || 'unknown',
				referrer: request.headers.get('Referer') || undefined,
				utm_source: userData.utm_source,
				utm_medium: userData.utm_medium,
				utm_campaign: userData.utm_campaign,
				utm_term: userData.utm_term,
				utm_content: userData.utm_content,
				visitor_type: 'new', // TODO: Implement visitor tracking
				visitor_id: uniqueId,
				ip_address: userData.ip_address || '',
				user_agent: userData.user_agent || '',
			});

			if (!targetingResult.should_show) {
				console.log('Server: Targeting rules exclude this user:', targetingResult.reason);
				return successResponse({ test_paths: [] });
			}

			console.log('Server: Targeting rules allow this user:', targetingResult.reason);
		}

		const selectedVariant = testService.getVariantToShow(activeTest, isTestMode);

		// Log to Analytics Engine for real-time analytics
		console.log('[AbTest] ===============================');
		console.log('[AbTest] 📊 Logging impression to Analytics Engine');
		console.log('[AbTest] Test:', {
			test_id: activeTest.test_id,
			name: activeTest.name,
			status: activeTest.status,
		});
		console.log(
			'[AbTest] Variant:',
			selectedVariant
				? {
					variant_id: selectedVariant.variant_id,
					name: selectedVariant.name,
					page_path: selectedVariant.page_path,
				}
				: 'No variant selected',
		);
		console.log('[AbTest] ===============================');

		try {
			await analyticsEngineService.logImpression({
				test_id: activeTest.test_id,
				variant_id: selectedVariant ? selectedVariant.variant_id : null,
				country: userData.country,
				utm_source: userData.utm_source,
				utm_medium: userData.utm_medium,
				utm_campaign: userData.utm_campaign,
				utm_term: userData.utm_term,
				utm_content: userData.utm_content,
				device: userData.device,
				browser: userData.browser,
				os: userData.os,
				language: userData.language,
				city: userData.city,
			});
			console.log('[AbTest] ✅ Impression successfully logged to Analytics Engine');
		} catch (error) {
			console.error('[AbTest] ❌ Analytics Engine logging failed:', error);
			console.error('[AbTest] This means the impression will NOT be recorded for analytics!');
			// Don't throw - we don't want to break the test flow
		}

		if (selectedVariant) {
			// Fast path for redirect URL construction
			let redirectUrlStr;

			// Quick checks with early returns for each URL format case
			if (!selectedVariant.page_path) {
				// No page path - use referer with query param
				redirectUrlStr = request.headers.get('Referer') + (request.headers.get('Referer')?.includes('?') ? '&' : '?') + 'sh_exp=1';
			} else if (selectedVariant.page_path.startsWith('http')) {
				// Already a full URL - use directly
				redirectUrlStr = selectedVariant.page_path;
			} else {
				// Relative path - construct from referer
				const referer = request.headers.get('Referer')!;
				try {
					// Use optimized URL construction
					redirectUrlStr = createExperimentUrl(selectedVariant.page_path, referer).toString();
				} catch (e) {
					// Fallback for URL construction errors
					redirectUrlStr = referer + (referer.includes('?') ? '&' : '?') + 'sh_exp=1';
				}
			}

			// Ensure URL has protocol
			if (!redirectUrlStr.startsWith('http')) {
				redirectUrlStr = 'https://' + redirectUrlStr;
			}

			// Return minimal payload with only required fields
			return successResponse({
				redirect_url: redirectUrlStr,
				has_redirect_url: true,
				variant_id: selectedVariant.variant_id,
				unique_id: uniqueId,
			});
		}

		const fallbackPayload = {
			user_data: userData,
			unique_id: uniqueId,
		};
		console.log('Server: Fallback response payload:', JSON.stringify(fallbackPayload));
		return successResponse(fallbackPayload);
	},
	// splitCacheMiddleware, // Temporarily disabled cache for debugging
	publicCorsMiddleware,
	methodMiddleware(['POST']),
	errorHandlerMiddleware,
);
