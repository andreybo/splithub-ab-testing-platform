// src/middleware/authMiddleware.ts
import { Env } from '../types';
import { AuthService } from '../services/authService';
import { errorResponse } from '../utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../constants/statusCodes';
import { Handler, Middleware } from './index';

/**
 * Authentication middleware for protecting routes
 */
export const authMiddleware: Middleware = (handler: Handler) => {
  return async (request: Request, env: Env) => {
    try {
      const authService = new AuthService(env);
      const token = authService.extractToken(request);

      if (!token) {
        return errorResponse(
          StatusCodes.UNAUTHORIZED,
          ErrorCodes.AUTHENTICATION_ERROR,
          'Authentication required'
        );
      }

      const user = await authService.verifyAuth(token);

      if (!user) {
        return errorResponse(
          StatusCodes.UNAUTHORIZED,
          ErrorCodes.AUTHENTICATION_ERROR,
          'Invalid or expired token'
        );
      }

      // Add user to request context by creating a new request with custom headers
      const authenticatedRequest = new Request(request, {
        headers: new Headers(request.headers)
      });
      
      // Add user info to headers for downstream handlers to access
      authenticatedRequest.headers.set('X-User-ID', user.id.toString());
      authenticatedRequest.headers.set('X-User-Email', user.email);

      return handler(authenticatedRequest, env);
    } catch (error) {
      console.error('Auth middleware error:', error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Authentication failed'
      );
    }
  };
};

/**
 * Optional authentication middleware - continues even if not authenticated
 */
export const optionalAuthMiddleware: Middleware = (handler: Handler) => {
  return async (request: Request, env: Env) => {
    try {
      const authService = new AuthService(env);
      const token = authService.extractToken(request);

      if (token) {
        const user = await authService.verifyAuth(token);
        
        if (user) {
          // Add user to request context
          const authenticatedRequest = new Request(request, {
            headers: new Headers(request.headers)
          });
          
          authenticatedRequest.headers.set('X-User-ID', user.id.toString());
          authenticatedRequest.headers.set('X-User-Email', user.email);
          
          return handler(authenticatedRequest, env);
        }
      }

      // Continue without authentication
      return handler(request, env);
    } catch (error) {
      console.error('Optional auth middleware error:', error);
      // Continue without authentication on error
      return handler(request, env);
    }
  };
};