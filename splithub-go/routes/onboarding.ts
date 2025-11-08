// routes/onboarding.ts
import { Env } from '../src/types';
import { OnboardingService } from '../src/services/onboardingService';
import { AuthService } from '../src/services/authService';
import { errorResponse, successResponse } from '../src/utils/responseUtils';
import { StatusCodes, ErrorCodes } from '../src/constants/statusCodes';

/**
 * Clean and normalize a website URL to extract just the domain
 * Removes protocol (http/https) and trailing slashes
 */
function cleanDomainUrl(websiteUrl: string): string {
  try {
    if (!websiteUrl || typeof websiteUrl !== 'string') {
      throw new Error('Invalid domain format');
    }

    // Remove protocol if present
    let cleanUrl = websiteUrl.trim().replace(/^https?:\/\//, '');

    // Remove trailing slash if present
    cleanUrl = cleanUrl.replace(/\/$/, '');

    // Remove www. prefix if present (optional, keep if you want to preserve www)
    cleanUrl = cleanUrl.replace(/^www\./, '');

    // Remove any path, query parameters, or fragments
    cleanUrl = cleanUrl.split('/')[0].split('?')[0].split('#')[0];

    // Basic domain validation - should contain at least one dot and valid characters
    if (!cleanUrl || !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanUrl)) {
      throw new Error('Invalid domain format');
    }

    // Validate that we have a valid domain format by testing with URL constructor
    // Add https:// temporarily for URL validation
    const testUrl = new URL(`https://${cleanUrl}`);

    // Return the clean domain
    return cleanUrl;
  } catch (error) {
    throw new Error('Invalid domain format');
  }
}

interface OnboardingData {
  howDidYouHear: string;
  companyRole: string;
  experienceWithABTesting: string;
  companySize?: string;
  primaryGoal?: string;
}

interface CreateProjectRequest {
  websiteUrl?: string;
}

interface AddDomainRequest {
  websiteUrl: string;
}

interface CreateTestRequest {
  name: string;
  page_path: string;
  description?: string;
}

/**
 * Handle onboarding survey completion
 */
export async function handleOnboardingSurvey(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const onboardingData: OnboardingData = await request.json();

    // Validate required fields
    if (!onboardingData.howDidYouHear || !onboardingData.companyRole || !onboardingData.experienceWithABTesting) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Missing required onboarding data'
      );
    }

    const onboardingService = new OnboardingService(env);

    // Create personal project
    const project = await onboardingService.createPersonalProject(user.id, user.email);

    // Complete onboarding
    await onboardingService.completeOnboarding(user.id, onboardingData);

    return successResponse({
      message: 'Onboarding completed successfully',
      project: project,
      currentStep: 'project_creation'
    });

  } catch (error: any) {
    console.error('Onboarding survey error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to complete onboarding'
    );
  }
}

/**
 * Handle creating first test with domain (DEPRECATED - use handleAddDomain instead)
 * This route now only adds the domain, user must create test separately
 */
export async function handleCreateFirstTest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const { websiteUrl }: CreateProjectRequest = await request.json();
    const projectId = new URL(request.url).searchParams.get('project_id');

    if (!websiteUrl || !projectId) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Website URL and project ID are required'
      );
    }

    // Clean and validate domain format
    let cleanedDomain: string;
    try {
      cleanedDomain = cleanDomainUrl(websiteUrl);
    } catch {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Invalid website URL format'
      );
    }

    const onboardingService = new OnboardingService(env);
    // Only add domain, don't create test automatically
    const website = await onboardingService.addDomain(user.id, projectId, cleanedDomain);

    return successResponse({
      message: 'Domain added successfully. Please create your test next.',
      website: website,
      currentStep: 'test_creation',
      // Include website_id so frontend knows which website to create test for
      next_action: 'create_test',
      website_id: website.website_id
    });

  } catch (error: any) {
    console.error('Add domain error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to add domain'
    );
  }
}

/**
 * Add domain to project (separate step)
 */
export async function handleAddDomain(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const { websiteUrl }: AddDomainRequest = await request.json();
    const projectId = new URL(request.url).searchParams.get('project_id');

    if (!websiteUrl || !projectId) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Website URL and project ID are required'
      );
    }

    // Clean and validate domain format
    let cleanedDomain: string;
    try {
      cleanedDomain = cleanDomainUrl(websiteUrl);
    } catch {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Invalid website URL format'
      );
    }

    const onboardingService = new OnboardingService(env);
    const website = await onboardingService.addDomain(user.id, projectId, cleanedDomain);

    return successResponse({
      message: 'Domain added successfully',
      website: website,
      currentStep: 'domain_addition'
    });

  } catch (error: any) {
    console.error('Add domain error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to add domain'
    );
  }
}

/**
 * Create test for existing website
 */
export async function handleCreateTest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const websiteId = new URL(request.url).searchParams.get('website_id');

    if (!websiteId) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Website ID is required'
      );
    }

    // Parse and validate request data
    let requestData: CreateTestRequest;
    try {
      const body = await request.text();
      if (!body.trim()) {
        return errorResponse(
          StatusCodes.BAD_REQUEST,
          ErrorCodes.VALIDATION_ERROR,
          'Test data is required: name, page_path, and description'
        );
      }
      requestData = JSON.parse(body);
    } catch (error) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Invalid JSON data'
      );
    }

    // Validate required test data
    if (!requestData.name || !requestData.page_path) {
      return errorResponse(
        StatusCodes.BAD_REQUEST,
        ErrorCodes.VALIDATION_ERROR,
        'Test name and page path are required'
      );
    }

    const onboardingService = new OnboardingService(env);
    const test = await onboardingService.createTestForWebsite(user.id, websiteId, requestData);

    return successResponse({
      message: 'Test created successfully',
      test: test,
      currentStep: 'test_creation'
    });

  } catch (error: any) {
    console.error('Create test error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to create test'
    );
  }
}

/**
 * Complete onboarding flow
 */
export async function handleCompleteOnboarding(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const onboardingService = new OnboardingService(env);
    await onboardingService.finishOnboarding(user.id);

    return successResponse({
      message: 'Onboarding completed successfully',
      currentStep: 'completed'
    });

  } catch (error: any) {
    console.error('Complete onboarding error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to complete onboarding'
    );
  }
}

/**
 * Get onboarding status for user
 */
export async function handleGetOnboardingStatus(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const onboardingService = new OnboardingService(env);
    const isComplete = await onboardingService.isOnboardingComplete(user.id);
    const currentStep = await onboardingService.getCurrentStep(user.id);

    return successResponse({
      onboarding_completed: Boolean(user.onboarding_completed),
      isComplete: isComplete,
      currentStep: currentStep,
      user_id: user.id,
      email: user.email
    });

  } catch (error: any) {
    console.error('Get onboarding status error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get onboarding status'
    );
  }
}

/**
 * Get detailed onboarding progress
 */
export async function handleGetOnboardingProgress(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return errorResponse(
      StatusCodes.METHOD_NOT_ALLOWED,
      ErrorCodes.METHOD_NOT_ALLOWED,
      'Method not allowed'
    );
  }

  try {
    // Get user from auth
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
        'Invalid authentication'
      );
    }

    const onboardingService = new OnboardingService(env);
    const progress = await onboardingService.getUserProgress(user.id);
    const currentStep = await onboardingService.getCurrentStep(user.id);
    const isComplete = await onboardingService.isOnboardingComplete(user.id);

    return successResponse({
      progress: progress,
      currentStep: currentStep,
      isComplete: isComplete,
      user_id: user.id,
      email: user.email
    });

  } catch (error: any) {
    console.error('Get onboarding progress error:', error);
    return errorResponse(
      StatusCodes.INTERNAL_SERVER_ERROR,
      ErrorCodes.INTERNAL_ERROR,
      'Failed to get onboarding progress'
    );
  }
}
