// src/middleware/index.ts
import { Env } from '../types';
import { errorResponse } from '../utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../constants/statusCodes';

/**
 * Handler function type
 */
export type Handler = (request: Request, env: Env) => Promise<Response>;

/**
 * Middleware function type
 */
export type Middleware = (handler: Handler) => Handler;

/**
 * Middleware for handling errors
 */
export const errorHandlerMiddleware: Middleware = (handler: Handler) => {
	return async (request: Request, env: Env) => {
		try {
			return await handler(request, env);
		} catch (error) {
			console.error('Unhandled error:', error);

			if (error instanceof Error) {
				return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, 'Internal server error', {
					message: error.message,
				});
			}

			return errorResponse(StatusCodes.INTERNAL_SERVER_ERROR, ErrorCodes.INTERNAL_ERROR, 'Internal server error', {
				message: 'Unknown error',
			});
		}
	};
};

/**
 * Middleware for request method (no validation)
 */
export const methodMiddleware = (methods: string[]): Middleware => {
	return (handler: Handler) => {
		return async (request: Request, env: Env) => {
			// Allow all methods
			return handler(request, env);
		};
	};
};

/**
 * Middleware for CORS preflight requests
 */
export const corsMiddleware: Middleware = (handler: Handler) => {
	return async (request: Request, env: Env) => {
		// Get the Origin header from the request
		const origin = request.headers.get('Origin');
		console.log('Request origin:', origin);

		// Define allowed origins
		const allowedOrigins = ['http://localhost:3000', 'https://app.splithub.io', 'http://127.0.0.1:3000'];

		// Determine the CORS origin to use
		let corsOrigin = 'https://app.splithub.io'; // Default to production

		if (origin) {
			// Check if origin is in allowed list or is localhost
			if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
				corsOrigin = origin;
			}
		}

		// Handle preflight requests
		if (request.method === 'OPTIONS') {
			return new Response(null, {
				status: 200,
				headers: {
					'Access-Control-Allow-Origin': corsOrigin,
					'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
					'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
					'Access-Control-Max-Age': '86400',
					'Access-Control-Allow-Credentials': 'true',
					Vary: 'Origin',
				},
			});
		}

		// Process the actual request
		const response = await handler(request, env);

		// Add CORS headers to the response
		const newHeaders = new Headers(response.headers);
		newHeaders.set('Access-Control-Allow-Origin', corsOrigin);
		newHeaders.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
		newHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');
		newHeaders.set('Access-Control-Allow-Credentials', 'true');
		newHeaders.set('Vary', 'Origin');

		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: newHeaders,
		});
	};
};

/**
 * Middleware for CORS preflight requests for public client endpoints (allows all origins)
 */
export const publicCorsMiddleware: Middleware = (handler: Handler) => {
	return async (request: Request, env: Env) => {
		// Get the Origin header from the request
		const origin = request.headers.get('Origin');
		console.log('Request origin (public):', origin);

		// For public endpoints, use the request origin or default
		const corsOrigin = origin || 'https://app.splithub.io';

		// Handle preflight requests
		if (request.method === 'OPTIONS') {
			return new Response(null, {
				status: 200,
				headers: {
					'Access-Control-Allow-Origin': corsOrigin,
					'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
					'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
					'Access-Control-Max-Age': '86400',
					'Access-Control-Allow-Credentials': 'true',
					Vary: 'Origin',
				},
			});
		}

		// Process the actual request
		const response = await handler(request, env);

		// Add CORS headers to the response
		const newHeaders = new Headers(response.headers);
		newHeaders.set('Access-Control-Allow-Origin', corsOrigin);
		newHeaders.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
		newHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');
		newHeaders.set('Access-Control-Allow-Credentials', 'true');
		newHeaders.set('Vary', 'Origin');

		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers: newHeaders,
		});
	};
};

/**
 * Cache middleware for /split endpoint to handle high-traffic requests
 */
export const splitCacheMiddleware: Middleware = (handler: Handler) => {
	return async (request: Request, env: Env) => {
		const url = new URL(request.url);
		const segments = url.pathname.split('/').filter(Boolean);

		// Only apply caching to /split endpoint with website_id
		if (segments[0] !== 'split' || segments.length !== 2) {
			return handler(request, env);
		}

		const websiteId = segments[1];
		const referer = request.headers.get('Referer');
		const origin = request.headers.get('Origin');

		// Extract domain from referer or origin
		let domain = '';
		if (referer) {
			try {
				domain = new URL(referer).hostname;
			} catch (e) {
				// Continue to handler if referer is invalid
				return handler(request, env);
			}
		} else if (origin) {
			try {
				domain = new URL(origin).hostname;
			} catch (e) {
				return handler(request, env);
			}
		}

		if (!domain) {
			return handler(request, env);
		}

		// Cache key format: split_cache:{websiteId}:{domain}
		const cacheKey = `split_cache:${websiteId}:${domain}`;

		try {
			// Try to get cached response
			const cachedResponse = await env.exredis.get(cacheKey);
			if (cachedResponse) {
				console.log(`Cache hit for ${cacheKey}`);
				const parsedResponse = JSON.parse(cachedResponse);

				// Return cached response with CORS headers
				return new Response(JSON.stringify(parsedResponse.data), {
					status: parsedResponse.status,
					headers: {
						'Content-Type': 'application/json',
						'Access-Control-Allow-Origin': origin || referer || 'https://app.splithub.io',
						'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
						'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
						'Access-Control-Allow-Credentials': 'true',
						Vary: 'Origin',
						'X-Cache': 'HIT',
					},
				});
			}

			// Cache miss - proceed to handler
			console.log(`Cache miss for ${cacheKey}`);
			const response = await handler(request, env);

			// Cache successful responses
			if (response.status === 200) {
				const responseData: any = await response.json();
				const cacheData = {
					status: response.status,
					data: responseData,
					timestamp: Date.now(),
				};

				// Determine TTL based on response type
				let ttl = 300; // 5 minutes default

				// If no active tests, cache longer
				if (responseData?.test_paths && Array.isArray(responseData.test_paths) && responseData.test_paths.length === 0) {
					ttl = 1800; // 30 minutes for "no tests"
					console.log(`Caching "no tests" response for ${websiteId}:${domain} for 30 minutes`);
				} else if (responseData?.redirect_url) {
					ttl = 60; // 1 minute for redirects (to preserve A/B testing)
				}

				await env.exredis.put(cacheKey, JSON.stringify(cacheData), { expirationTtl: ttl });
				console.log(`Cached response for ${cacheKey} with TTL ${ttl}s`);

				// Return response with cache miss header
				const newHeaders = new Headers(response.headers);
				newHeaders.set('X-Cache', 'MISS');
				newHeaders.set('X-Cache-TTL', ttl.toString());

				return new Response(JSON.stringify(responseData), {
					status: response.status,
					headers: newHeaders,
				});
			}

			// Don't cache error responses
			return response;
		} catch (error) {
			console.error('Cache middleware error:', error);
			// Fallback to handler if cache fails
			return handler(request, env);
		}
	};
};

/**
 * Apply multiple middleware to a handler
 */
export const applyMiddleware = (handler: Handler, ...middleware: Middleware[]): Handler => {
	return middleware.reduceRight((h, m) => m(h), handler);
};

// Re-export auth middleware
export { authMiddleware, optionalAuthMiddleware } from './authMiddleware';
