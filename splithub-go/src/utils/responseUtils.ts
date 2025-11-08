// src/utils/responseUtils.ts
import { StatusCodes } from '../constants/statusCodes';

/**
 * Standard API response format
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Creates a successful API response
 */
export function successResponse<T>(data: T): Response {
  const responseBody: ApiResponse<T> = {
    success: true,
    data
  };

  return new Response(JSON.stringify(responseBody), {
    status: StatusCodes.OK,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Creates an error API response
 */
export function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: any
): Response {
  const responseBody: ApiResponse<null> = {
    success: false,
    error: {
      code,
      message,
      details
    }
  };

  return new Response(JSON.stringify(responseBody), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Adds CORS headers to a response
 */
export function addCorsHeaders(response: Response, origin?: string, allowAllOrigins?: boolean): Response {
  // Get the origin from the request or use default allowed origins
  const allowedOrigins = [
    'http://localhost:3000',
    'https://app.splithub.io',
    'http://127.0.0.1:3000'
  ];

  // Default to production origin if none provided
  let corsOrigin = 'https://app.splithub.io';

  if (origin) {
    // For client endpoints, allow all origins; for API endpoints, check allowed list
    if (allowAllOrigins) {
      corsOrigin = origin;
    } else if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      corsOrigin = origin;
    }
  }

  const newHeaders = new Headers(response.headers);
  newHeaders.set('Access-Control-Allow-Origin', corsOrigin);
  newHeaders.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  newHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept');
  newHeaders.set('Access-Control-Allow-Credentials', 'true');
  newHeaders.set('Vary', 'Origin');

  return new Response(response.body, {
    status: response.status,
    headers: newHeaders,
  });
}

/**
 * Creates a response for OPTIONS requests (CORS preflight)
 */
export function createOptionsResponse(origin?: string, allowAllOrigins?: boolean): Response {
  // Get the origin from the request or use default allowed origins
  const allowedOrigins = [
    'http://localhost:3000',
    'https://app.splithub.io',
    'http://127.0.0.1:3000'
  ];

  // Default to production origin if none provided
  let corsOrigin = 'https://app.splithub.io';

  if (origin) {
    // For client endpoints, allow all origins; for API endpoints, check allowed list
    if (allowAllOrigins) {
      corsOrigin = origin;
    } else if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      corsOrigin = origin;
    }
  }

  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
      'Access-Control-Max-Age': '86400',
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin',
    },
  });
}