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

      const testId = segments[2];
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
      console.log('=== Save Targeting Rules Request ===');
      const url = new URL(request.url);
      const segments = url.pathname.split('/').filter(Boolean);
      console.log('URL segments:', segments);

      if (segments.length < 3) {
        console.log('Error: Test ID is required');
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test ID is required'
        );
      }

      const testId = segments[2];
      console.log('Test ID:', testId);

      let body: any;
      try {
        body = await request.json();
        console.log('Request body:', JSON.stringify(body, null, 2));
      } catch (parseError) {
        console.error('Error parsing request body:', parseError);
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Invalid JSON in request body'
        );
      }

      if (!body.rules || !Array.isArray(body.rules)) {
        console.log('Error: Rules array is required');
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Rules array is required'
        );
      }

      console.log(`Attempting to save ${body.rules.length} rules for test ${testId}`);

      const targetingService = new TargetingService(env);
      const savedRules = await targetingService.saveTargetingRules(testId, body.rules);

      console.log('Successfully saved rules:', savedRules.length);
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

      if (segments.length < 4) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test ID is required'
        );
      }

      const testId = segments[2];
      const body: any = await request.json();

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
