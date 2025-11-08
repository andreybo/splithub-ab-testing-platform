// src/routes/verification.ts
import { Env } from '../src/types';
import { applyMiddleware, publicCorsMiddleware, errorHandlerMiddleware, methodMiddleware } from '../src/middleware';
import { successResponse, errorResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';
import { validateRequiredFields } from '../src/utils/validationUtils';
import { LoggingService } from '../src/services/loggingService';
import { TestService } from '../src/services/testService';

interface VerificationRequest {
  test_id: string;
  variant_id: string;
  unique_id: string;
  test_url?: string;
  is_successful?: boolean;
  verification_notes?: string;
}

// Entry point for Cloudflare Worker
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    console.log("Verification Worker: Fetch event triggered");
    return handleVerificationRequest(request, env);
  }
};

/**
 * Main handler for test verification requests with middleware applied
 */
export const handleVerificationRequest = applyMiddleware(
  async (request: Request, env: Env): Promise<Response> => {
    console.log("Handling verification request...");

    // Parse request body
    const body = await request.json() as VerificationRequest;
    console.log("Request body parsed:", body);

    // Initialize services
    const loggingService = new LoggingService(env);
    const testService = new TestService(env);

    try {
      // Log verification event
      await loggingService.logVerificationResult(
        body.test_id,
        body.variant_id,
        body.unique_id,
        {
          test_url: body.test_url,
          is_successful: body.is_successful ?? true,
          verification_notes: body.verification_notes ?? '',
          verified_at: new Date().toISOString()
        }
      );

      return successResponse({
        success: true,
        message: "Verification logged successfully",
        verified_at: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error during verification:", error);
      return errorResponse(
        StatusCodes.INTERNAL_SERVER_ERROR,
        ErrorCodes.INTERNAL_ERROR,
        "Failed to log verification"
      );
    }
  },
  publicCorsMiddleware,
  methodMiddleware(['POST']),
  errorHandlerMiddleware
);