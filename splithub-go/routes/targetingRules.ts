// routes/targetingRules.ts

import { Env } from '../src/types';
import { TargetingService } from '../src/services/targetingService';
import { applyMiddleware, corsMiddleware, methodMiddleware } from '../src/middleware';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import {
  successResponse,
  errorResponse
} from '../src/utils/responseUtils';
import {
  TargetingRuleType,
  TargetingEvaluationContext
} from '../src/models/targetingRules';

interface TargetingRuleRequest {
  rule_type: TargetingRuleType;
  rule_config: any;
  is_include: boolean;
  priority: number;
}

/**
 * GET /targeting-rules/:testId - Get targeting rules for a test
 */
export const getTargetingRules = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const segments = url.pathname.split('/').filter(Boolean);

      if (segments.length < 3) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test ID is required'
        );
      }

      const testId = segments[2]; // api/targeting-rules/:testId
      const targetingService = new TargetingService(env);

      const rules = await targetingService.getTargetingRules(testId);

      if (!rules) {
        return errorResponse(
          StatusCodes.NOT_FOUND,
          ErrorCodes.RESOURCE_NOT_FOUND,
          'Targeting rules not found'
        );
      }

      return successResponse(rules);
    } catch (error) {
      console.error('Error fetching targeting rules:', error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Failed to fetch targeting rules'
      );
    }
  },
  corsMiddleware,
  methodMiddleware(['GET'])
);

/**
 * POST /targeting-rules/:testId - Save targeting rules for a test
 */
export const saveTargetingRules = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const segments = url.pathname.split('/').filter(Boolean);

      if (segments.length < 3) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test ID is required'
        );
      }

      const testId = segments[2]; // api/targeting-rules/:testId
      const body = await request.json() as { rules: any[], context: TargetingEvaluationContext };

      if (!body.rules || !Array.isArray(body.rules)) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Rules array is required'
        );
      }

      const targetingService = new TargetingService(env);
      const savedRules = await targetingService.saveTargetingRules(testId, body.rules);

      return successResponse({
        message: 'Targeting rules saved successfully',
        rules: savedRules
      });
    } catch (error) {
      console.error('Error saving targeting rules:', error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Failed to save targeting rules'
      );
    }
  },
  corsMiddleware,
  methodMiddleware(['POST'])
);

/**
 * POST /targeting-rules/:testId/evaluate - Evaluate targeting rules for a user
 */
export const evaluateTargetingRules = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const segments = url.pathname.split('/').filter(Boolean);

      if (segments.length < 3) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test ID is required'
        );
      }

      const testId = segments[2]; // api/targeting-rules/:testId/evaluate
      const body = await request.json() as any;

      // If there's no context in body, use body as context
      const context = body.context || body;

      const targetingService = new TargetingService(env);
      const result = await targetingService.evaluateTargeting(testId, context as TargetingEvaluationContext);

      return successResponse(result);
    } catch (error) {
      console.error('Error evaluating targeting rules:', error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        'Failed to evaluate targeting rules'
      );
    }
  },
  corsMiddleware,
  methodMiddleware(['POST'])
);

/**
 * Handle DELETE /api/targeting-rules/:testId - Delete all targeting rules for a test
 */
export const deleteTargetingRules = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    const url = new URL(request.url);
    const pathSegments = url.pathname.split('/');
    const testId = pathSegments[pathSegments.length - 1];

    if (!testId) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        "Test ID is required"
      );
    }

    try {
      const targetingService = new TargetingService(env);
      await targetingService.saveTargetingRules(testId, []); // Empty array deletes all rules

      return successResponse({
        message: 'All targeting rules deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting targeting rules:', error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        "Failed to delete targeting rules"
      );
    }
  },
  corsMiddleware,
  methodMiddleware(['DELETE'])
);
