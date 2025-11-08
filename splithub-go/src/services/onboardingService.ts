// src/services/onboardingService.ts
import { Env } from '../types';
import { DatabaseService, generateUUID, formatDateForD1 } from './databaseService';
import { AuthService } from './authService';

/**
 * Clean and normalize a page path from various input formats
 * Extracts just the path from URLs like /path, domain.com/path, https://domain.com/path
 */
function cleanPagePath(pagePath: string): string {
  try {
    if (!pagePath || typeof pagePath !== 'string') {
      return '/';
    }

    let cleanPath = pagePath.trim();

    // If it starts with http/https, extract path from URL
    if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
      try {
        const url = new URL(cleanPath);
        cleanPath = url.pathname;
      } catch {
        // If URL parsing fails, try to extract path manually
        cleanPath = cleanPath.replace(/^https?:\/\/[^/]+/, '');
      }
    }
    // If it contains domain.com/path format, extract just the path part
    else if (cleanPath.includes('.') && cleanPath.includes('/')) {
      const pathStart = cleanPath.indexOf('/');
      if (pathStart > 0) {
        cleanPath = cleanPath.substring(pathStart);
      }
    }

    // Ensure path starts with /
    if (!cleanPath.startsWith('/')) {
      cleanPath = `/${cleanPath}`;
    }

    // Remove query parameters and fragments
    cleanPath = cleanPath.split('?')[0].split('#')[0];

    return cleanPath;
  } catch (error) {
    // Return root path if anything goes wrong
    return '/';
  }
}

export interface OnboardingStep {
  step_name: string;
  completed_at?: string;
  data?: any;
}

export interface OnboardingProgress {
  survey_completed?: OnboardingStep;
  project_created?: OnboardingStep;
  domain_added?: OnboardingStep;
  test_created?: OnboardingStep;
  onboarding_finished?: OnboardingStep;
}

export class OnboardingService extends DatabaseService {
  private authService: AuthService;

  constructor(env: Env) {
    super(env);
    this.authService = new AuthService(env);
  }

  /**
   * Track completion of an onboarding step
   */
  async completeStep(userId: string, stepName: string, stepData?: any): Promise<void> {
    try {
      const now = formatDateForD1();

      await this.write(
        `INSERT OR REPLACE INTO onboarding_progress 
         (user_id, step_name, completed_at, data, created_at) 
         VALUES (?, ?, ?, ?, ?)`,
        [
          userId,
          stepName,
          now,
          stepData ? JSON.stringify(stepData) : null,
          now
        ]
      );
    } catch (error) {
      console.error(`[OnboardingService] Failed to track step ${stepName} for user ${userId}:`, error);
      // Don't throw error to avoid breaking the onboarding flow
      // The step tracking is optional and shouldn't prevent onboarding completion
    }
  }

  /**
   * Get user's onboarding progress
   */
  async getUserProgress(userId: string): Promise<OnboardingProgress> {
    try {
      const results = await this.query(
        'SELECT step_name, completed_at, data FROM onboarding_progress WHERE user_id = ?',
        [userId]
      );

      const progress: OnboardingProgress = {};

      results.forEach((row: any) => {
        progress[row.step_name as keyof OnboardingProgress] = {
          step_name: row.step_name,
          completed_at: row.completed_at,
          data: row.data ? JSON.parse(row.data) : null
        };
      });

      return progress;
    } catch (error) {
      console.error(`[OnboardingService] Failed to get progress for user ${userId}:`, error);
      // Return empty progress object if query fails
      return {};
    }
  }

  /**
   * Get current onboarding step for user
   */
  async getCurrentStep(userId: string): Promise<string> {
    const progress = await this.getUserProgress(userId);

    if (!progress.survey_completed) return 'survey';
    if (!progress.project_created) return 'project_creation';
    if (!progress.domain_added) return 'domain_addition';
    if (!progress.test_created) return 'test_creation';
    if (!progress.onboarding_finished) return 'completion';

    return 'completed';
  }

  /**
   * Check if onboarding is fully completed
   */
  async isOnboardingComplete(userId: string): Promise<boolean> {
    try {
      const progress = await this.getUserProgress(userId);
      return !!(progress.survey_completed && progress.project_created);
    } catch (error) {
      console.error(`[OnboardingService] Failed to check completion for user ${userId}:`, error);
      // Fall back to checking the legacy onboarding_completed flag
      try {
        const user = await this.query('SELECT onboarding_completed FROM users WHERE id = ?', [userId]);
        return user.length > 0 && Boolean((user[0] as any).onboarding_completed);
      } catch (fallbackError) {
        console.error(`[OnboardingService] Fallback check also failed:`, fallbackError);
        return false;
      }
    }
  }

  /**
   * Create personal project for new user with 500k impressions
   */
  async createPersonalProject(userId: string, userEmail: string): Promise<any> {
    const projectId = generateUUID();
    const now = formatDateForD1();

    const projectName = `Personal`;

    // Create project with 500k impressions
    await this.write(
      'INSERT INTO projects (project_id, user_id, name, created_at, max_impressions, spent_impressions, reserved_impressions, deleted_impressions, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [projectId, userId, projectName, now, 500000, 0, 0, 0, 0]
    );

    // Give user admin access to the project
    await this.write(
      'INSERT INTO project_access (user_id, project_id, email, access_level) VALUES (?, ?, ?, ?)',
      [userId, projectId, userEmail, 'admin']
    );

    // Track project creation step
    await this.completeStep(userId, 'project_created', { project_id: projectId });

    const project = {
      project_id: projectId,
      user_id: userId,
      name: projectName,
      created_at: now,
      max_impressions: 500000,
      spent_impressions: 0,
      reserved_impressions: 0,
      deleted_impressions: 0,
      is_deleted: 0
    };

    return project;
  }

  /**
   * Complete user onboarding with survey data
   */
  async completeOnboarding(userId: string, onboardingData: {
    howDidYouHear: string;
    companyRole: string;
    experienceWithABTesting: string;
    companySize?: string;
    primaryGoal?: string;
  }): Promise<void> {
    const now = formatDateForD1();

    // Store onboarding survey data
    await this.write(
      'INSERT INTO user_onboarding_data (user_id, how_did_you_hear, company_role, ab_testing_experience, company_size, primary_goal, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        userId,
        onboardingData.howDidYouHear,
        onboardingData.companyRole,
        onboardingData.experienceWithABTesting,
        onboardingData.companySize || '',
        onboardingData.primaryGoal || '',
        now
      ]
    );

    // Track survey completion step
    await this.completeStep(userId, 'survey_completed', onboardingData);

    // Mark onboarding as completed (legacy flag)
    await this.authService.completeOnboarding(userId);
  }

  /**
   * Add domain/website to project (separate from test creation)
   */
  async addDomain(userId: string, projectId: string, websiteUrl: string): Promise<any> {
    const websiteId = generateUUID();
    const now = formatDateForD1();

    // Create website
    await this.write(
      'INSERT INTO websites (website_id, project_id, domain, created_at, is_deleted) VALUES (?, ?, ?, ?, ?)',
      [websiteId, projectId, websiteUrl, now, 0]
    );

    // Track domain addition step
    await this.completeStep(userId, 'domain_added', { website_id: websiteId, domain: websiteUrl });

    return {
      website_id: websiteId,
      project_id: projectId,
      domain: websiteUrl,
      created_at: now,
      is_deleted: 0
    };
  }

  /**
   * Create a test for an existing website
   */
  async createTestForWebsite(userId: string, websiteId: string, testData: {
    name: string;
    page_path: string;
    description?: string;
  }): Promise<any> {
    const testId = generateUUID();
    const now = formatDateForD1();

    // Get website domain to construct full URL
    const websiteResult = await this.query(
      'SELECT domain FROM websites WHERE website_id = ?',
      [websiteId]
    );

    if (!websiteResult || websiteResult.length === 0) {
      throw new Error('Website not found');
    }

    const domain = (websiteResult[0] as any).domain;
    // Clean and normalize the page path
    const pagePath = cleanPagePath(testData.page_path);
    const fullUrl = `https://${domain}${pagePath}`;

    // Create A/B test with user data
    await this.write(
      'INSERT INTO tests (test_id, website_id, name, page_path, full_url, description, status, test_type, variants_amount, created_at, updated_at, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        testId,
        websiteId,
        testData.name,
        pagePath,
        fullUrl,
        testData.description || '',
        'inactive',
        'split',
        0, // variants_amount starts at 0, user will add variants later
        now,
        now,
        0
      ]
    );

    // Track test creation step
    await this.completeStep(userId, 'test_created', { test_id: testId, website_id: websiteId });

    return {
      test_id: testId,
      website_id: websiteId,
      name: testData.name,
      page_path: pagePath,
      full_url: fullUrl,
      description: testData.description || '',
      status: 'inactive',
      test_type: 'split',
      variants_amount: 0,
      created_at: now,
      updated_at: now,
      is_deleted: 0
    };
  }

  /**
   * Complete the full onboarding process
   */
  async finishOnboarding(userId: string): Promise<void> {
    await this.completeStep(userId, 'onboarding_finished', { completed: true });
  }

  /**
   * Create first A/B test for user (legacy method for backward compatibility)
   */
  async createFirstTest(userId: string, projectId: string, websiteUrl: string): Promise<any> {
    const testId = generateUUID();
    const websiteId = generateUUID();
    const now = formatDateForD1();

    // First create website
    await this.write(
      'INSERT INTO websites (website_id, project_id, domain, created_at, is_deleted) VALUES (?, ?, ?, ?, ?)',
      [websiteId, projectId, websiteUrl, now, 0]
    );

    // Track domain addition step
    await this.completeStep(userId, 'domain_added', { website_id: websiteId, domain: websiteUrl });

    // Create sample A/B test
    const testName = 'Welcome Test - Button Color';
    const testDescription = 'Test different button colors to improve conversion rates';
    const pagePath = '/';
    const fullUrl = `https://${websiteUrl}${pagePath}`;

    await this.write(
      'INSERT INTO tests (test_id, website_id, name, page_path, full_url, description, status, test_type, variants_amount, created_at, updated_at, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        testId,
        websiteId,
        testName,
        pagePath,
        fullUrl,
        testDescription,
        'inactive',
        'split',
        0, // variants_amount starts at 0, user will add variants later
        now,
        now,
        0
      ]
    );

    // Track test creation step
    await this.completeStep(userId, 'test_created', { test_id: testId, website_id: websiteId });

    return {
      website: {
        website_id: websiteId,
        project_id: projectId,
        domain: websiteUrl,
        created_at: now,
        is_deleted: 0
      },
      test: {
        test_id: testId,
        website_id: websiteId,
        name: testName,
        page_path: pagePath,
        full_url: fullUrl,
        description: testDescription,
        status: 'inactive',
        test_type: 'split',
        variants_amount: 0,
        created_at: now,
        is_deleted: 0
      }
    };
  }
}
