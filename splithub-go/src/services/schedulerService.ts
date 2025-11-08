// src/services/schedulerService.ts
import { Env } from '../types';
import { DatabaseService } from './databaseService';
import { SplitCacheService } from './splitCacheService';
import { DomainBlockingService } from './scheduler/domainBlockingService';
import { TestCacheService } from './scheduler/testCacheService';
import { TestLifecycleService } from './scheduler/testLifecycleService';
import { MetricsAggregationService } from './scheduler/metricsAggregationService';

/**
 * Main scheduler service that orchestrates all scheduling tasks
 */
export class SchedulerService extends DatabaseService {
  private splitCacheService: SplitCacheService;
  private domainBlockingService: DomainBlockingService;
  private testCacheService: TestCacheService;
  private testLifecycleService: TestLifecycleService;
  private metricsAggregationService: MetricsAggregationService;
  private env: Env;

  constructor(env: Env) {
    super(env);
    this.env = env;
    this.splitCacheService = new SplitCacheService(env);
    this.domainBlockingService = new DomainBlockingService(env);
    this.testCacheService = new TestCacheService(env);
    this.testLifecycleService = new TestLifecycleService(env);
    this.metricsAggregationService = new MetricsAggregationService(env);
  }

  /**
   * Main scheduler method - runs every 10 minutes
   */
  async runScheduledTasks(): Promise<{
    aggregated: number;
    started: number;
    stopped: number;
    blocked: number;
    errors: string[]
  }> {
    console.log('[SchedulerService] Starting scheduled tasks...');

    const results = {
      aggregated: 0,
      started: 0,
      stopped: 0,
      blocked: 0,
      errors: [] as string[]
    };

    // 1. Update domain block list (before other tasks)
    try {
      results.blocked = await this.domainBlockingService.updateDomainBlockList();
    } catch (error) {
      const errorMsg = `Domain blocking failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    // 2. Check test metrics (lightweight - only impressions/conversions)
    try {
      results.aggregated = await this.metricsAggregationService.checkTestMetrics();
    } catch (error) {
      const errorMsg = `Metrics aggregation failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    // 3. Start pending tests
    try {
      results.started = await this.testLifecycleService.startPendingTests();
    } catch (error) {
      const errorMsg = `Starting tests failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    // 4. Stop completed tests (full aggregation happens here)
    try {
      results.stopped = await this.testLifecycleService.stopCompletedTests();
    } catch (error) {
      const errorMsg = `Stopping tests failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    // 5. Periodic cache cleanup (every 10 minutes)
    try {
      await this.splitCacheService.cleanupExpiredEntries();
    } catch (error) {
      const errorMsg = `Cache cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    // 6. CRITICAL: Update test cache to fix any inconsistencies caused by domain blocking
    try {
      console.log('[SchedulerService] Updating test cache to ensure consistency...');
      const updatedCaches = await this.testCacheService.updateAllTestCaches();
      console.log(`[SchedulerService] Updated cache for ${updatedCaches} websites to fix any inconsistencies`);
    } catch (error) {
      const errorMsg = `Test cache update failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('[SchedulerService]', errorMsg);
      results.errors.push(errorMsg);
    }

    console.log('[SchedulerService] Scheduled tasks completed:', results);
    return results;
  }

  // Delegate methods to appropriate services for backward compatibility

  /**
   * Get test for specific path - delegates to TestCacheService
   */
  async getTestForPath(websiteId: string, pagePath: string): Promise<any | null> {
    return this.testCacheService.getTestForPath(websiteId, pagePath);
  }

  /**
   * Get cached test for path - delegates to TestCacheService
   */
  async getCachedTestForPath(websiteId: string, pagePath: string): Promise<any | null> {
    return this.testCacheService.getCachedTestForPath(websiteId, pagePath);
  }

  /**
   * Get cached test paths - delegates to TestCacheService
   */
  async getCachedTestPaths(websiteId: string): Promise<string[]> {
    return this.testCacheService.getCachedTestPaths(websiteId);
  }

  /**
   * Check if domain is blocked - delegates to DomainBlockingService
   */
  async isDomainBlocked(websiteId: string): Promise<{ blocked: boolean; reason?: string }> {
    return this.domainBlockingService.isDomainBlocked(websiteId);
  }

  /**
   * Check if page path is valid - delegates to DomainBlockingService
   */
  async isPagePathValid(websiteId: string, pagePath: string): Promise<boolean> {
    return this.domainBlockingService.isPagePathValid(websiteId, pagePath);
  }

  /**
   * Perform full aggregation - delegates to MetricsAggregationService
   */
  async performFullAggregation(testId: string): Promise<void> {
    return this.metricsAggregationService.performFullAggregation(testId);
  }

  /**
   * Health check for scheduler services
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    services: {
      database: boolean;
      cache: boolean;
      domainBlocking: boolean;
    };
    lastRun?: Date;
  }> {
    const health: {
      status: 'healthy' | 'degraded' | 'unhealthy';
      services: {
        database: boolean;
        cache: boolean;
        domainBlocking: boolean;
      };
    } = {
      status: 'healthy',
      services: {
        database: false,
        cache: false,
        domainBlocking: false
      }
    };

    try {
      // Test database connectivity
      await this.queryFirst('SELECT 1 as test');
      health.services.database = true;
    } catch (error) {
      console.error('[SchedulerService] Database health check failed:', error);
    }

    try {
      // Test cache connectivity
      await this.env.exredis.get('health_check_test');
      health.services.cache = true;
    } catch (error) {
      console.error('[SchedulerService] Cache health check failed:', error);
    }

    try {
      // Test domain blocking service
      await this.domainBlockingService.isDomainBlocked('test');
      health.services.domainBlocking = true;
    } catch (error) {
      console.error('[SchedulerService] Domain blocking service health check failed:', error);
    }

    // Determine overall health
    const healthyServices = Object.values(health.services).filter(Boolean).length;
    if (healthyServices === 3) {
      health.status = 'healthy';
    } else if (healthyServices >= 2) {
      health.status = 'degraded';
    } else {
      health.status = 'unhealthy';
    }

    return health;
  }
}