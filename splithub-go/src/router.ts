// src/router.ts
import { Env } from './types';
import { Handler } from './middleware';
import { errorResponse } from './utils/responseUtils';
import { StatusCodes, ErrorCodes } from './constants/statusCodes';

// Import route handlers
import { handleAbTestRequest } from '../routes/abTest';
import { handleConversionRequest } from '../routes/conversion';
import { handleCacheUpdateRequest } from '../routes/updateCache';
import { handleClearCacheRequest } from '../routes/clearCache';
import { handleShImpressionRequest } from '../routes/impression';
import { handleCreateCheckoutSession } from '../routes/createCheckoutSession';
import { handleStripeWebhook } from '../routes/stripeWebhook';
import { handleAiAnalyze } from '../routes/aiAnalyze';
import { handleTestsRequest } from '../routes/tests';
import { handleEventRequest } from '../routes/logs';
import { handleProjectsAndWebsitesRequest } from '../routes/projects';
import { handleVerificationRequest } from '../routes/verification';
import { getTargetingRules, saveTargetingRules, evaluateTargetingRules } from '../routes/targetingRulesNew';
import {
	handleRegister,
	handleLogin,
	handleLogout,
	handleProfile,
	handleGoogleAuth,
	handleGoogleCallback,
	handleGoogleAuthDebug,
} from '../routes/auth';
import {
	handleOnboardingSurvey,
	handleCreateFirstTest,
	handleGetOnboardingStatus,
	handleAddDomain,
	handleCreateTest,
	handleCompleteOnboarding,
	handleGetOnboardingProgress,
} from '../routes/onboarding';
import { handleImpressionBlockingRequest } from '../routes/impressionBlocking';
import {
	handleGetProfile,
	handleUpdateProfile,
	handleUpdatePassword,
	handleGetSubscription,
	handleGetBillingHistory,
	handleExportData,
	handleDeleteAccount,
	handleGetImpressionUsage,
} from '../routes/profile';
import { handleManualSchedulerTrigger, handleSchedulerHealthCheck } from '../routes/scheduler';
import { handleGetAnalyticsData, handleGetDatabaseData, handleCompareData } from '../routes/diagnostics';
import { handleCacheInvalidation, handleCacheStats, handleCacheDebug, handleCacheCleanup } from '../routes/splitCache';
import { handleCacheWarmingRequest, handleManualCacheWarmingRequest } from '../routes/cacheWarming';
import { handleCronCacheWarmingRequest } from '../routes/cronCacheWarming';
import { handleComprehensiveCacheRefresh, handleCacheStatusCheck } from '../routes/comprehensiveCache';
import { handleClearAllCacheRequest } from '../routes/clearAllCache';

/**
 * Handle targeting rules requests
 */
const handleTargetingRulesRequest: Handler = async (request: Request, env: Env): Promise<Response> => {
	const url = new URL(request.url);
	const method = request.method;

	// Parse the path to determine which action to take
	const pathSegments = url.pathname.split('/').filter(Boolean);

	if (pathSegments.length >= 2 && pathSegments[0] === 'api' && pathSegments[1] === 'targeting-rules') {
		if (method === 'GET') {
			return getTargetingRules(request, env);
		} else if (method === 'POST') {
			// Check if it's an evaluate request
			if (pathSegments.length > 3 && pathSegments[3] === 'evaluate') {
				return evaluateTargetingRules(request, env);
			} else {
				return saveTargetingRules(request, env);
			}
		}
	}

	return errorResponse(StatusCodes.NOT_FOUND, ErrorCodes.RESOURCE_NOT_FOUND, 'Targeting rules endpoint not found');
};

interface Route {
	pattern: string | RegExp;
	handler: Handler;
	method?: string | string[];
	requiresOriginCheck?: boolean;
}

// List of allowed origins for API routes
const ALLOWED_ORIGINS = ['http://localhost:3000', 'https://app.splithub.io'];

/**
 * Check if the request origin is allowed
 */
function isOriginAllowed(request: Request): boolean {
	const origin = request.headers.get('Origin');

	// Allow requests without Origin header (direct API calls)
	if (!origin) {
		return true;
	}

	// Check against allowed origins
	if (ALLOWED_ORIGINS.includes(origin)) {
		return true;
	}

	// Allow localhost in development (any port)
	if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
		return true;
	}

	console.log('[Router] Origin not allowed:', origin);
	return false;
}

/**
 * The router contains all routes and their handlers
 */
export class Router {
	private routes: Route[] = [
		// AB Testing routes
		{
			pattern: /^\/split\/[^/]+$/,
			handler: handleAbTestRequest,
		},

		// Conversion tracking
		{
			pattern: '/conversion',
			handler: handleConversionRequest,
		},

		// Cache management
		{
			pattern: /^\/update-cache\/[^/]+$/,
			handler: handleCacheUpdateRequest,
		},

		// Clear cache (public)
		{
			pattern: '/clear-cache',
			handler: handleClearCacheRequest,
		},

		// Split cache management
		{
			pattern: '/api/split-cache/invalidate',
			handler: handleCacheInvalidation,
			method: 'POST',
		},
		{
			pattern: '/api/split-cache/stats',
			handler: handleCacheStats,
			method: 'POST',
		},
		{
			pattern: '/api/split-cache/debug',
			handler: handleCacheDebug,
			method: 'GET',
		},
		{
			pattern: '/api/split-cache/cleanup',
			handler: handleCacheCleanup,
			method: 'POST',
		},

		// Impression blocking management
		{
			pattern: '/impression-blocking',
			handler: handleImpressionBlockingRequest,
			method: ['GET', 'POST'],
		},

		// Scheduler management
		{
			pattern: '/scheduler/trigger',
			handler: handleManualSchedulerTrigger,
			method: 'POST',
		},
		{
			pattern: '/scheduler/health',
			handler: handleSchedulerHealthCheck,
			method: 'GET',
		},

		// Diagnostics endpoints
		{
			pattern: /^\/diagnostics\/analytics\/[^/]+$/,
			handler: handleGetAnalyticsData,
			method: 'GET',
		},
		{
			pattern: /^\/diagnostics\/database\/[^/]+$/,
			handler: handleGetDatabaseData,
			method: 'GET',
		},
		{
			pattern: /^\/diagnostics\/compare\/[^/]+$/,
			handler: handleCompareData,
			method: 'GET',
		},

		// Cache warming (for cron jobs and manual triggers)
		{
			pattern: '/cache-warming',
			handler: handleCacheWarmingRequest,
			method: 'POST',
		},
		{
			pattern: '/cache-warming/manual',
			handler: handleManualCacheWarmingRequest,
			method: 'POST',
		},
		{
			pattern: '/cache-warming/cron',
			handler: handleCronCacheWarmingRequest,
			method: 'POST',
		},

		// Clear all cache (public endpoint for debugging)
		{
			pattern: /^\/clear-all-cache\/[^/]+$/,
			handler: handleClearAllCacheRequest,
			method: ['GET', 'POST'],
		},

		// Comprehensive cache management
		{
			pattern: '/api/cache/refresh',
			handler: handleComprehensiveCacheRefresh,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/cache/status',
			handler: handleCacheStatusCheck,
			method: 'GET',
			requiresOriginCheck: true,
		},

		// Impression tracking
		{
			pattern: '/impression',
			handler: handleShImpressionRequest as Handler,
		},

		// Stripe integration
		{
			pattern: '/create-checkout-session',
			handler: handleCreateCheckoutSession,
			method: 'POST',
		},
		{
			pattern: '/webhook',
			handler: handleStripeWebhook,
			method: 'POST',
		},

		// AI Analysis
		{
			pattern: '/ai-analyze',
			handler: handleAiAnalyze,
			method: 'POST',
		},

		// Test management API
		{
			pattern: /^\/api\/tests/,
			handler: handleTestsRequest,
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/test_variants/,
			handler: handleTestsRequest,
			requiresOriginCheck: true,
		},

		// Event logging
		{
			pattern: '/logs',
			handler: handleEventRequest,
			method: 'POST',
		},

		// Test verification
		{
			pattern: '/verification',
			handler: handleVerificationRequest,
			method: 'POST',
		},

		// Project management API
		{
			pattern: /^\/api\/projects/,
			handler: handleProjectsAndWebsitesRequest,
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/websites/,
			handler: handleProjectsAndWebsitesRequest,
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/project_access/,
			handler: handleProjectsAndWebsitesRequest,
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/save-exclusions/,
			handler: handleProjectsAndWebsitesRequest,
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/users\/email/,
			handler: handleProjectsAndWebsitesRequest,
			requiresOriginCheck: true,
		},

		// Targeting rules API
		{
			pattern: /^\/api\/targeting-rules/,
			handler: handleTargetingRulesRequest,
			method: ['GET', 'POST'],
			requiresOriginCheck: true,
		},

		// Authentication routes
		{
			pattern: '/api/auth/google/debug',
			handler: handleGoogleAuthDebug,
			method: 'GET',
		},
		{
			pattern: '/api/auth/register',
			handler: handleRegister,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/auth/login',
			handler: handleLogin,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/auth/logout',
			handler: handleLogout,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/auth/profile',
			handler: handleProfile,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/auth/google',
			handler: handleGoogleAuth,
			method: 'GET',
		},
		{
			pattern: '/api/auth/google/callback',
			handler: handleGoogleCallback,
			method: 'GET',
		},

		// Profile management routes
		{
			pattern: '/api/profile',
			handler: handleGetProfile,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile',
			handler: handleUpdateProfile,
			method: 'PUT',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile/password',
			handler: handleUpdatePassword,
			method: 'PUT',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile/subscription',
			handler: handleGetSubscription,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile/billing',
			handler: handleGetBillingHistory,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/user/billing-history',
			handler: handleGetBillingHistory,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/user/impression-usage',
			handler: handleGetImpressionUsage,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile/export',
			handler: handleExportData,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/profile/delete',
			handler: handleDeleteAccount,
			method: 'DELETE',
			requiresOriginCheck: true,
		},

		// Onboarding routes
		{
			pattern: '/api/onboarding/status',
			handler: handleGetOnboardingStatus,
			method: 'GET',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/onboarding/survey',
			handler: handleOnboardingSurvey,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/onboarding\/first-test/,
			handler: handleCreateFirstTest,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/onboarding\/add-domain/,
			handler: handleAddDomain,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: /^\/api\/onboarding\/create-test/,
			handler: handleCreateTest,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/onboarding/complete',
			handler: handleCompleteOnboarding,
			method: 'POST',
			requiresOriginCheck: true,
		},
		{
			pattern: '/api/onboarding/progress',
			handler: handleGetOnboardingProgress,
			method: 'GET',
			requiresOriginCheck: true,
		},
	];

	/**
	 * Route a request to the appropriate handler
	 */
	async route(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		const { pathname } = url;
		const method = request.method;

		console.log(`[Router] Incoming request: ${method} ${pathname}`);

		// Find matching route
		for (const route of this.routes) {
			console.log(`[Router] Checking route: ${route.pattern} (methods: ${route.method || 'any'})`);
			const isMethodMatch =
				!route.method ||
				(typeof route.method === 'string' && route.method === method) ||
				(Array.isArray(route.method) && route.method.includes(method));

			if (!isMethodMatch) {
				console.log(`[Router] Method mismatch for ${route.pattern}`);
				continue;
			}

			const isPatternMatch = typeof route.pattern === 'string' ? pathname === route.pattern : route.pattern.test(pathname);

			if (!isPatternMatch) {
				console.log(`[Router] Pattern mismatch for ${route.pattern}`);
				continue;
			}
			console.log(`[Router] Matched route: ${route.pattern}`);

			// Check origin if required
			if (route.requiresOriginCheck && !isOriginAllowed(request)) {
				return errorResponse(StatusCodes.FORBIDDEN, ErrorCodes.AUTHORIZATION_ERROR, 'Origin not allowed');
			}

			// Route to handler
			return route.handler(request, env);
		}

		// Return 404 for unmatched routes
		return errorResponse(StatusCodes.NOT_FOUND, ErrorCodes.RESOURCE_NOT_FOUND, 'Resource not found');
	}
}
