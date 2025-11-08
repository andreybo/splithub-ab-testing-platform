// src/index.ts
import { Env } from './types';
import { Router } from './router';
import { createOptionsResponse, addCorsHeaders } from './utils/responseUtils';
import { StatusCodes, ErrorCodes } from './constants/statusCodes';
import { errorResponse } from './utils/responseUtils';
import { handleScheduledTrigger } from '../routes/scheduler';

/**
 * Main SplitHub Worker implementation
 */
export default {
  /**
   * Handle incoming HTTP requests
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    console.log("Worker received request!"); // Added for debugging
    console.log(`${request.method} ${new URL(request.url).pathname}`);
    
    const url = new URL(request.url);
    const isClientEndpoint = url.pathname.startsWith('/split') || 
                           url.pathname.startsWith('/impression') || 
                           url.pathname.startsWith('/conversion');

    // Handle OPTIONS requests for CORS preflight
    if (request.method === 'OPTIONS') {
      return createOptionsResponse(request.headers.get('Origin') ?? undefined, isClientEndpoint);
    }

    try {
      // Initialize router and process the request
      const router = new Router();
      const response = await router.route(request, env);

      // Add CORS headers to the response
      return addCorsHeaders(response, request.headers.get('Origin') ?? undefined, isClientEndpoint);
    } catch (error) {
      console.error('Unhandled error in request processing:', error);

      // Create an appropriate error response
      let errorResp;
      if (error instanceof Error) {
        errorResp = errorResponse(
          StatusCodes.INTERNAL_SERVER_ERROR,
          ErrorCodes.INTERNAL_ERROR,
          'Internal Server Error',
          {
            message: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
          }
        );
      } else {
        errorResp = errorResponse(
          StatusCodes.INTERNAL_SERVER_ERROR,
          ErrorCodes.INTERNAL_ERROR,
          'Unknown Internal Server Error'
        );
      }

      // Add CORS headers to error responses  
      return addCorsHeaders(errorResp, request.headers.get('Origin') ?? undefined, isClientEndpoint);
    }
  },

  /**
   * Handle scheduled cron triggers
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log('[Worker] Scheduled event triggered at:', new Date(event.scheduledTime).toISOString());

    // Wait for the scheduler to complete
    ctx.waitUntil(handleScheduledTrigger(event, env));
  },
};