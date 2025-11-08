// src/services/scheduler/testLifecycleService.ts
import { Env } from '../../types';
import { DatabaseService } from '../databaseService';
import { SplitCacheService } from '../splitCacheService';
import { TestCacheService } from './testCacheService';

interface TestToCheck {
  test_id: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  impression_limit: number;
  spent_impressions: number;
  website_id: string;
  project_id: string;
}

interface ProjectLimits {
  project_id: string;
  max_impressions: number;
  spent_impressions: number;
  reserved_impressions: number;
}

/**
 * Service responsible for test lifecycle management (start/stop tests)
 */
export class TestLifecycleService extends DatabaseService {
  private env: Env;
  private splitCacheService: SplitCacheService;
  private testCacheService: TestCacheService;

  constructor(env: Env) {
    super(env);
    this.env = env;
    this.splitCacheService = new SplitCacheService(env);
    this.testCacheService = new TestCacheService(env);
  }

  /**
   * Start tests that are scheduled to begin
   */
  async startPendingTests(): Promise<number> {
    console.log('[TestLifecycleService] Checking for tests to start...');

    try {
      const now = new Date().toISOString();

      // Find tests that should be started
      const testsToStart = await this.query<TestToCheck>(
        `SELECT t.test_id, t.website_id, w.project_id, t.start_date, t.impression_limit
         FROM tests t 
         JOIN websites w ON t.website_id = w.website_id
         WHERE t.status = 'in progress' 
         AND t.start_date IS NOT NULL 
         AND t.start_date <= ? 
         AND (t.is_deleted = 0 OR t.is_deleted IS NULL)`,
        [now]
      );

      let startedCount = 0;

      for (const test of testsToStart) {
        try {
          // Check subscription limits before starting (0 means check existing reservations)
          const canStart = await this.checkSubscriptionLimits(test.project_id, 0);

          if (canStart) {
            // Reset spent_impressions to 0 when restarting a test
            await this.query(
              `UPDATE tests SET status = 'active', spent_impressions = 0, updated_at = ? WHERE test_id = ?`,
              [now, test.test_id]
            );

            // Update all caches comprehensively for test activation
            console.log(`Test ${test.test_id} activated (spent_impressions reset to 0), updating all caches comprehensively`);

            try {
              const { ComprehensiveCacheService } = await import('../comprehensiveCacheService');
              const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
              await comprehensiveCacheService.refreshAllCachesForTestActivation(test.test_id);

              console.log(`Test ${test.test_id} activated: all caches updated comprehensively`);
            } catch (error) {
              console.error(`Failed to update all caches for test activation ${test.test_id}:`, error);

              // Fallback to individual cache updates
              await this.splitCacheService.invalidateWebsiteCache(test.website_id);
              await this.testCacheService.updateTestCache(test.website_id);

              // IMPORTANT: Update DomainBlockingService cache immediately, don't wait for cron
              const { DomainBlockingService } = await import('./domainBlockingService');
              const domainBlockingService = new DomainBlockingService(this.env);
              await domainBlockingService.updateTestPathCache(test.website_id);
              await domainBlockingService.removeDomainBlock(test.website_id);
              console.log(`Test ${test.test_id} - domain blocking cache updated (fallback)`);

              // Warm up cache for the activated test
              const { CacheWarmingService } = await import('../cacheWarmingService');
              const cacheWarmingService = new CacheWarmingService(this.env);
              await cacheWarmingService.warmWebsiteCache(test.website_id);
              console.log(`Test ${test.test_id} - cache warmed (fallback)`);
            }

            console.log(`[TestLifecycleService] Started test: ${test.test_id}`);
            startedCount++;
          } else {
            console.log(`[TestLifecycleService] Cannot start test ${test.test_id} - subscription limits exceeded, keeping in progress status`);
            // Keep test in "in progress" status - don't change to inactive
            // It will be checked again in the next scheduler run
          }

        } catch (error) {
          console.error(`[TestLifecycleService] Error starting test ${test.test_id}:`, error);
        }
      }

      console.log(`[TestLifecycleService] Started ${startedCount} tests`);
      return startedCount;

    } catch (error) {
      console.error('[TestLifecycleService] Error in starting tests:', error);
      throw error;
    }
  }

  /**
   * Stop tests that have reached their end conditions
   */
  async stopCompletedTests(): Promise<number> {
    console.log('[TestLifecycleService] Checking for tests to stop...');

    try {
      const now = new Date().toISOString();

      // First, let's check if there are any tests with 'pausing' status
      const pausingTests = await this.query<{ test_id: string; status: string }>(
        `SELECT test_id, status FROM tests WHERE status = 'pausing' AND (is_deleted = 0 OR is_deleted IS NULL)`
      );

      console.log(`[TestLifecycleService] Found ${pausingTests.length} tests with 'pausing' status:`,
        pausingTests.map(t => `${t.test_id} (${t.status})`));

      // Find active and pausing tests
      const activeTests = await this.query<TestToCheck>(
        `SELECT t.test_id, t.status, t.website_id, w.project_id, t.end_date, t.impression_limit, t.spent_impressions
         FROM tests t 
         JOIN websites w ON t.website_id = w.website_id
         WHERE t.status IN ('active', 'pausing') 
         AND (t.is_deleted = 0 OR t.is_deleted IS NULL)`
      );

      console.log(`[TestLifecycleService] Query returned ${activeTests.length} active/pausing tests:`,
        activeTests.map(t => `${t.test_id} (${t.status})`));

      let stoppedCount = 0;

      for (const test of activeTests) {
        let shouldStop = false;
        let stopReason = '';

        try {
          // Always stop tests with "pausing" status
          if (test.status === 'pausing') {
            shouldStop = true;
            stopReason = 'Manual stop requested';
            console.log(`[TestLifecycleService] Test ${test.test_id} has status 'pausing', will be stopped`);
          }

          // Check end date
          if (!shouldStop && test.end_date && test.end_date <= now) {
            shouldStop = true;
            stopReason = 'End date reached';
          }

          // Check impression limits (use cached value from checkTestMetrics)
          if (!shouldStop && test.impression_limit > 0 && test.spent_impressions >= test.impression_limit) {
            shouldStop = true;
            stopReason = 'Impression limit reached';
          }

          // Check subscription limits (daily/monthly limits)
          if (!shouldStop) {
            const hasValidSubscription = await this.checkSubscriptionLimits(test.project_id, 0);
            if (!hasValidSubscription) {
              shouldStop = true;
              stopReason = 'Subscription limits exceeded';
            }
          }

          // Check if test has exceeded 3-month maximum duration
          if (!shouldStop && this.hasExceededMaxDuration(test)) {
            shouldStop = true;
            stopReason = '3-month maximum duration exceeded';
          }

          if (shouldStop) {
            // Stop the test and handle impression transfer
            await this.stopTestAndTransferImpressions(test, stopReason);

            // Update all caches comprehensively for test deactivation
            try {
              const { ComprehensiveCacheService } = await import('../comprehensiveCacheService');
              const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
              await comprehensiveCacheService.refreshAllCachesForTestDeactivation(test.test_id);

              console.log(`Test ${test.test_id} stopped: all caches updated comprehensively`);
            } catch (error) {
              console.error(`Failed to update all caches for test deactivation ${test.test_id}:`, error);

              // Fallback to individual cache update
              await this.testCacheService.updateTestCache(test.website_id);
              console.log(`Test ${test.test_id} stopped: fallback cache update completed`);
            }

            console.log(`[TestLifecycleService] Stopped test: ${test.test_id} (${stopReason})`);
            stoppedCount++;
          }

        } catch (error) {
          console.error(`[TestLifecycleService] Error checking test ${test.test_id}:`, error);
        }
      }

      console.log(`[TestLifecycleService] Stopped ${stoppedCount} tests`);
      return stoppedCount;

    } catch (error) {
      console.error('[TestLifecycleService] Error in stopping tests:', error);
      throw error;
    }
  }

  /**
   * Check subscription limits for a project
   */
  private async checkSubscriptionLimits(projectId: string, additionalImpressions: number = 0): Promise<boolean> {
    try {
      // Get project details
      const project = await this.queryFirst<ProjectLimits>(
        `SELECT max_impressions, spent_impressions, reserved_impressions FROM projects WHERE project_id = ?`,
        [projectId]
      );

      if (!project) {
        return false;
      }

      // For starting tests, check if reserved impressions are available
      // (impressions should already be reserved when test was created)
      const reservedImpressions = project.reserved_impressions || 0;

      // If additionalImpressions is 0, we're checking existing reservations
      if (additionalImpressions === 0) {
        // Test can start if it has reserved impressions (they were allocated during test creation)
        return reservedImpressions > 0;
      } else {
        // For new reservations, check against available impressions
        const usedImpressions = (project.spent_impressions || 0) + reservedImpressions;
        const availableImpressions = (project.max_impressions || 0) - usedImpressions;
        return availableImpressions >= additionalImpressions;
      }

    } catch (error) {
      console.error(`[TestLifecycleService] Error checking subscription limits for project ${projectId}:`, error);
      return false;
    }
  }

  /**
   * Check if test has exceeded 3-month maximum duration
   */
  private hasExceededMaxDuration(test: TestToCheck): boolean {
    if (!test.start_date) return false;

    const startDate = new Date(test.start_date);
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    return startDate <= threeMonthsAgo;
  }

  /**
   * Stop test and transfer impressions from reserved to spent
   */
  private async stopTestAndTransferImpressions(test: TestToCheck, reason: string): Promise<void> {
    const now = new Date().toISOString();

    try {
      // Perform full aggregation before stopping the test to preserve data
      try {
        const metricsService = new (await import('./metricsAggregationService')).MetricsAggregationService(this.env);
        await metricsService.performFullAggregation(test.test_id);
        console.log(`[TestLifecycleService] Completed aggregation for test ${test.test_id} before stopping`);
      } catch (aggregationError) {
        console.error(`[TestLifecycleService] Warning: Failed to aggregate data for test ${test.test_id}:`, aggregationError);
        // Continue with stopping the test even if aggregation fails
      }

      // Get fresh test data to ensure we have the most current spent_impressions
      const freshTestData = await this.queryFirst<TestToCheck>(
        `SELECT t.test_id, t.status, t.website_id, w.project_id, t.end_date, t.impression_limit, t.spent_impressions
         FROM tests t 
         JOIN websites w ON t.website_id = w.website_id
         WHERE t.test_id = ?`,
        [test.test_id]
      );

      const testToStop = freshTestData || test;
      console.log(`[TestLifecycleService] Fresh test data for ${test.test_id}: spent=${testToStop.spent_impressions}, reserved=${testToStop.impression_limit}`);

      // First, update the test status to inactive (pausing -> inactive)
      await this.query(
        `UPDATE tests SET status = 'inactive', updated_at = ? WHERE test_id = ?`,
        [now, test.test_id]
      );

      // Invalidate split cache for this website
      console.log(`Test ${test.test_id} stopped (${reason}), invalidating split cache`);
      await this.splitCacheService.invalidateWebsiteCache(test.website_id);

      // Get project information for this test
      const projectInfo = await this.queryFirst<ProjectLimits>(
        `SELECT p.project_id, p.spent_impressions, p.reserved_impressions, p.max_impressions
         FROM projects p 
         JOIN websites w ON w.project_id = p.project_id 
         WHERE w.website_id = ?`,
        [test.website_id]
      );

      if (projectInfo) {
        // Calculate impression balance changes using fresh test data
        const spentImpressions = testToStop.spent_impressions || 0;
        const reservedImpressions = testToStop.impression_limit || 0;

        let newSpentImpressions = projectInfo.spent_impressions || 0;
        let newReservedImpressions = projectInfo.reserved_impressions || 0;

        console.log(`[TestLifecycleService] Before update - Project ${projectInfo.project_id}: spent=${newSpentImpressions}, reserved=${newReservedImpressions}`);
        console.log(`[TestLifecycleService] Test ${test.test_id}: spent=${spentImpressions}, reserved=${reservedImpressions}`);

        if (spentImpressions <= reservedImpressions) {
          // Case 1: Spent less than or equal to reserved
          // Add spent impressions to project total
          newSpentImpressions += spentImpressions;
          // Free up unused reserved impressions (return them to available balance)
          newReservedImpressions = Math.max(0, newReservedImpressions - reservedImpressions);

          console.log(`[TestLifecycleService] Test ${test.test_id}: spent ${spentImpressions}/${reservedImpressions} reserved impressions, returning ${reservedImpressions - spentImpressions} unused impressions to balance`);
        } else {
          // Case 2: Spent more than reserved (overspent)
          // Add all spent impressions to project total
          newSpentImpressions += spentImpressions;
          // Free up all reserved impressions
          newReservedImpressions = Math.max(0, newReservedImpressions - reservedImpressions);

          const overspentAmount = spentImpressions - reservedImpressions;
          console.log(`[TestLifecycleService] Test ${test.test_id}: overspent by ${overspentAmount} impressions (spent ${spentImpressions}, reserved ${reservedImpressions})`);
        }

        // Update project spent and reserved impressions
        await this.query(
          `UPDATE projects SET spent_impressions = ?, reserved_impressions = ? WHERE project_id = ?`,
          [newSpentImpressions, newReservedImpressions, projectInfo.project_id]
        );

        // Clear reserved impressions from test (but keep spent_impressions for history)
        await this.query(
          `UPDATE tests SET impression_limit = 0 WHERE test_id = ?`,
          [test.test_id]
        );

        console.log(`[TestLifecycleService] Updated project ${projectInfo.project_id}: spent ${newSpentImpressions} (+${spentImpressions}), reserved ${newReservedImpressions} (-${reservedImpressions})`);
        console.log(`[TestLifecycleService] Cleared reserved impressions from test ${test.test_id}, kept spent_impressions: ${spentImpressions}`);
        console.log(`[TestLifecycleService] After update - Project ${projectInfo.project_id}: spent=${newSpentImpressions}, reserved=${newReservedImpressions}`);
      } else {
        console.log(`[TestLifecycleService] Warning: No project info found for test ${test.test_id} website ${test.website_id}`);
      }

      // Warm up cache for the stopped test (to cache "no active tests")
      try {
        const { ComprehensiveCacheService } = await import('../comprehensiveCacheService');
        const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
        await comprehensiveCacheService.refreshAllCachesForTestDeactivation(test.test_id);
        console.log(`Test ${test.test_id} stopped - all caches updated comprehensively`);
      } catch (cacheError) {
        console.error(`[TestLifecycleService] Error updating all caches for stopped test ${test.test_id}:`, cacheError);

        // Fallback to simple cache warming
        try {
          const { CacheWarmingService } = await import('../cacheWarmingService');
          const cacheWarmingService = new CacheWarmingService(this.env);
          await cacheWarmingService.warmWebsiteCache(test.website_id);
          console.log(`Test ${test.test_id} stopped - fallback cache warmed`);
        } catch (fallbackError) {
          console.error(`[TestLifecycleService] Fallback cache warming also failed for test ${test.test_id}:`, fallbackError);
        }
      }

    } catch (error) {
      console.error(`[TestLifecycleService] Error stopping test ${test.test_id} and transferring impressions:`, error);
      throw error;
    }
  }

  /**
   * Force stops a specific test by test_id
   */
  async stopSpecificTest(testId: string): Promise<boolean> {
    try {
      console.log(`[TestLifecycleService] Force stopping test: ${testId}`);

      // Get test information
      const test = await this.queryFirst<TestToCheck>(
        `SELECT test_id, status, start_date FROM tests WHERE test_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)`,
        [testId]
      );

      if (!test) {
        console.log(`[TestLifecycleService] Test ${testId} not found or already deleted`);
        return false;
      }

      if (test.status !== 'active' && test.status !== 'in progress') {
        console.log(`[TestLifecycleService] Test ${testId} cannot be stopped from status: ${test.status}`);
        return false;
      }

      // Stop test and transfer impressions
      await this.stopTestAndTransferImpressions(test, 'Force stopped via API');

      // Invalidate cache for test website
      const testInfo = await this.queryFirst<{ website_id: string }>(
        `SELECT website_id FROM tests WHERE test_id = ?`,
        [testId]
      );

      if (testInfo) {
        await this.splitCacheService.invalidateWebsiteCache(testInfo.website_id);
        console.log(`[TestLifecycleService] Invalidated cache for website: ${testInfo.website_id}`);
      }

      console.log(`[TestLifecycleService] Successfully stopped test: ${testId}`);
      return true;

    } catch (error) {
      console.error(`[TestLifecycleService] Error force stopping test ${testId}:`, error);
      throw error;
    }
  }
}
