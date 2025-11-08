import { DatabaseService, generateUUID, formatDateForD1, parseJSONField } from './databaseService';
import { CacheService } from './cacheService';
import { TargetingService } from './targetingService';
import { AnalyticsEngineService } from './analyticsEngineService';
import { SplitCacheService } from './splitCacheService';
import { Env } from '../types';
import { Test, TestVariant } from '../models';
import { TargetingEvaluationContext } from '../models/targetingRules';

interface ActiveTest extends Test {
  variants: TestVariant[];
  frozen?: string;
}

interface TestCachePayload {
  domains: string[];
  tests: { [page_path: string]: ActiveTest };
}

/**
 * Service for handling test-related operations
 */
export class TestService extends DatabaseService {
  private cacheService: CacheService;
  private targetingService: TargetingService;
  private analyticsEngineService: AnalyticsEngineService;
  private splitCacheService: SplitCacheService;
  private env: Env;

  constructor(env: Env) {
    super(env);
    this.env = env;
    this.cacheService = new CacheService(env);
    this.targetingService = new TargetingService(env);
    this.analyticsEngineService = new AnalyticsEngineService(env);
    this.splitCacheService = new SplitCacheService(env);
  }

  /**
   * Get a test by ID
   */
  async getTestById(testId: string): Promise<Test | null> {
    const test = await this.queryFirst<any>(
      'SELECT * FROM tests WHERE test_id = ? AND (is_deleted = \'false\' OR is_deleted = 0 OR is_deleted IS NULL)',
      [testId]
    );

    if (!test) {
      return null;
    }

    const variants = await this.getVariantsByTestId(testId);

    return {
      ...test,
      is_deleted: Boolean(test.is_deleted),
      variants
    };
  }

  /**
   * Get tests for a website
   */
  async getTestsByWebsiteId(websiteId: string): Promise<Test[]> {
    const tests = await this.query<any>(
      `SELECT * FROM tests 
       WHERE website_id = ? AND (is_deleted = 'false' OR is_deleted = 0 OR is_deleted IS NULL)
       ORDER BY created_at DESC`,
      [websiteId]
    );

    // Debug: check spent_impressions directly from database
    console.log(`[TestService] Tests from DB for website ${websiteId}:`, tests.map(t => ({ test_id: t.test_id, spent_impressions: t.spent_impressions, name: t.name })));

    // Get variants for each test
    const testsWithVariants = await Promise.all(
      tests.map(async (test) => {
        const variants = await this.getVariantsByTestId(test.test_id);
        return {
          ...test,
          is_deleted: Boolean(test.is_deleted),
          variants
        };
      })
    );

    return testsWithVariants;
  }

  /**
   * Get variants for a test
   */
  async getVariantsByTestId(testId: string): Promise<TestVariant[]> {
    return await this.query<TestVariant>(
      'SELECT * FROM test_variants WHERE test_id = ? ORDER BY created_at ASC',
      [testId]
    );
  }

  /**
   * Create a new test
   */
  async createTest(testData: Partial<Test>): Promise<Test> {
    const testId = generateUUID();
    const now = formatDateForD1();

    const newTest = {
      test_id: testId,
      is_deleted: false,
      spent_impressions: 0,
      created_at: now,
      ...testData
    };

    await this.write(
      `INSERT INTO tests (
        test_id, website_id, start_date, end_date, name, page_path, 
        status, test_type, traffic_percentage, created_at, variants_amount,
        impression_limit, is_deleted, full_url, spent_impressions, description, old_test
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        testId,
        newTest.website_id,
        newTest.start_date || null,
        newTest.end_date || null,
        newTest.name,
        newTest.page_path,
        newTest.status,
        newTest.test_type,
        newTest.traffic_percentage || null,
        now,
        newTest.variants_amount || 0,
        newTest.impression_limit || null,
        0, // is_deleted
        newTest.full_url,
        0, // spent_impressions
        newTest.description || null,
        newTest.old_test || 0
      ]
    );

    // Automatically create a default variant
    try {
      await this.createTestVariant({
        test_id: testId,
        name: 'default',
        full_url: newTest.full_url || '',
        page_path: newTest.page_path || ''
      });

      console.log(`Created default variant for test ${testId}`);
    } catch (error) {
      console.error(`Failed to create default variant for test ${testId}:`, error);
      // Don't throw error here, just log it since the test was created successfully
    }

    // If test is created as active, update all caches immediately
    if (newTest.status === 'active' && newTest.website_id) {
      console.log(`Test ${testId} created as active, updating all caches comprehensively`);

      try {
        const { ComprehensiveCacheService } = await import('./comprehensiveCacheService');
        const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
        await comprehensiveCacheService.refreshAllCachesForTestActivation(testId);

        console.log(`Test ${testId} created as active: all caches updated comprehensively`);
      } catch (error) {
        console.error(`Failed to update all caches for new active test ${testId}:`, error);

        // Fallback to individual cache updates
        try {
          await this.splitCacheService.invalidateWebsiteCache(newTest.website_id);

          const { TestCacheService } = await import('./scheduler/testCacheService');
          const testCacheService = new TestCacheService(this.env);
          await testCacheService.updateTestCache(newTest.website_id);

          // Also update domain blocking cache
          const { DomainBlockingService } = await import('./scheduler/domainBlockingService');
          const domainBlockingService = new DomainBlockingService(this.env);
          await domainBlockingService.updateDomainBlockList();

          // Warm up cache for the new active test
          const { CacheWarmingService } = await import('./cacheWarmingService');
          const cacheWarmingService = new CacheWarmingService(this.env);
          await cacheWarmingService.warmWebsiteCache(newTest.website_id);

          console.log(`Test ${testId} created as active: fallback cache update completed`);
        } catch (fallbackError) {
          console.error(`Fallback cache update also failed for test ${testId}:`, fallbackError);
        }
      }
    }

    return newTest as Test;
  }

  /**
   * Create a new test variant and update the test's variants_amount
   */
  async createTestVariant(variantData: Partial<TestVariant>): Promise<TestVariant> {
    console.log(`[TestService] Creating variant with data:`, variantData);

    const variantId = generateUUID();
    const now = formatDateForD1();

    const newVariant = {
      variant_id: variantId,
      created_at: now,
      ...variantData
    };

    console.log(`[TestService] Generated variant ID: ${variantId}, inserting variant:`, {
      variant_id: variantId,
      test_id: newVariant.test_id,
      name: newVariant.name,
      full_url: newVariant.full_url,
      page_path: newVariant.page_path,
      created_at: now
    });

    await this.write(
      `INSERT INTO test_variants (
        variant_id, test_id, name, full_url, page_path, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        variantId,
        newVariant.test_id,
        newVariant.name,
        newVariant.full_url,
        newVariant.page_path,
        now
      ]
    );

    console.log(`[TestService] Successfully inserted variant: ${variantId}`);

    if (variantData.test_id) {
      try {
        // Get current variants count
        const variants = await this.getVariantsByTestId(variantData.test_id);
        const variantsCount = variants.length;

        console.log(`[TestService] Updating test ${variantData.test_id} variants_amount to ${variantsCount}`);

        // Update the test record with the new variants count
        await this.write(
          'UPDATE tests SET variants_amount = ? WHERE test_id = ?',
          [variantsCount, variantData.test_id]
        );
      } catch (error) {
        console.error("Failed to update variants_amount after creating variant:", error);
        // Continue anyway since the variant was created successfully
      }
    }

    console.log(`[TestService] Created variant successfully:`, newVariant);
    return newVariant as TestVariant;
  }

  /**
   * Update a test
   */
  async updateTest(testId: string, updateData: Partial<Test>): Promise<Test> {

    // Get the current test before updating to check for status changes
    const currentTest = await this.getTestById(testId);

    // Build dynamic update query
    const updateFields = [];
    const values = [];

    for (const key in updateData) {
      if (key !== 'test_id' && updateData[key as keyof Test] !== undefined) {
        updateFields.push(`${key} = ?`);
        values.push(updateData[key as keyof Test]);
      }
    }

    if (updateFields.length === 0) {
      // No fields to update, return current test
      return currentTest as Test;
    }

    // Note: updated_at column doesn't exist in tests table, so we skip it
    values.push(testId);

    await this.write(
      `UPDATE tests SET ${updateFields.join(', ')} WHERE test_id = ?`,
      values
    );

    // Invalidate split cache if status changed
    if (currentTest && updateData.status && currentTest.status !== updateData.status) {
      console.log(`Test ${testId} status changed from ${currentTest.status} to ${updateData.status}, updating all caches comprehensively`);

      // If test is being activated, update all caches immediately
      if (updateData.status === 'active') {
        console.log(`Test ${testId} activated, updating all caches comprehensively`);
        try {
          const { ComprehensiveCacheService } = await import('./comprehensiveCacheService');
          const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
          await comprehensiveCacheService.refreshAllCachesForTestActivation(testId);

          console.log(`Test ${testId} activation: all caches updated comprehensively`);
        } catch (error) {
          console.error(`Failed to update all caches for test activation ${testId}:`, error);

          // Fallback to individual cache updates
          await this.splitCacheService.invalidateWebsiteCache(currentTest.website_id);
          this.updateWebsiteCacheWithVariants(currentTest.website_id).catch((error: any) => {
            console.error(`Background cache update failed for website ${currentTest.website_id}:`, error);
          });

          import('./scheduler/domainBlockingService').then(async ({ DomainBlockingService }) => {
            try {
              const domainBlockingService = new DomainBlockingService(this.env);
              await domainBlockingService.updateDomainBlockList();
            } catch (error) {
              console.error(`Failed to update domain blocking for website ${currentTest.website_id}:`, error);
            }
          });

          console.log(`Test ${testId} activation: fallback cache update initiated`);
        }
      }

      // If test is being stopped/paused, update all caches immediately
      if (updateData.status === 'stopped' || updateData.status === 'paused') {
        console.log(`Test ${testId} stopped/paused, updating all caches comprehensively`);
        try {
          const { ComprehensiveCacheService } = await import('./comprehensiveCacheService');
          const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
          await comprehensiveCacheService.refreshAllCachesForTestDeactivation(testId);

          console.log(`Test ${testId} stop/pause: all caches updated comprehensively`);
        } catch (error) {
          console.error(`Failed to update all caches for test deactivation ${testId}:`, error);

          // Fallback to individual cache updates
          await this.splitCacheService.invalidateWebsiteCache(currentTest.website_id);
          this.updateWebsiteCacheWithVariants(currentTest.website_id).catch((error: any) => {
            console.error(`Background cache update failed for website ${currentTest.website_id}:`, error);
          });

          import('./scheduler/domainBlockingService').then(async ({ DomainBlockingService }) => {
            try {
              const domainBlockingService = new DomainBlockingService(this.env);
              await domainBlockingService.updateDomainBlockList();
            } catch (error) {
              console.error(`Failed to update domain blocking for website ${currentTest.website_id}:`, error);
            }
          });

          console.log(`Test ${testId} stop/pause: fallback cache update initiated`);
        }
      }
    }

    return await this.getTestById(testId) as Test;
  }

  /**
   * Soft delete a test
   */
  async deleteTest(testId: string): Promise<Test> {
    // Get test info before deletion for cache invalidation
    const currentTest = await this.getTestById(testId);

    await this.write(
      'UPDATE tests SET is_deleted = 1 WHERE test_id = ?',
      [testId]
    );

    // Invalidate all caches after deletion
    if (currentTest) {
      console.log(`Test ${testId} deleted, updating all caches comprehensively`);

      try {
        const { ComprehensiveCacheService } = await import('./comprehensiveCacheService');
        const comprehensiveCacheService = new ComprehensiveCacheService(this.env);
        await comprehensiveCacheService.refreshAllCachesForTestDeactivation(testId);

        console.log(`Test ${testId} deleted: all caches updated comprehensively`);
      } catch (error) {
        console.error(`Failed to update all caches after test deletion ${testId}:`, error);

        // Fallback to individual cache updates
        try {
          await this.splitCacheService.invalidateWebsiteCache(currentTest.website_id);

          const { TestCacheService } = await import('./scheduler/testCacheService');
          const testCacheService = new TestCacheService(this.env);
          await testCacheService.updateTestCache(currentTest.website_id);

          console.log(`Test ${testId} deleted: fallback cache update completed`);
        } catch (fallbackError) {
          console.error(`Fallback cache update also failed for deleted test ${testId}:`, fallbackError);
        }
      }
    }

    return await this.getTestById(testId) as Test;
  }

  /**
   * Get cached test data for a website - optimized version with fast path
   */
  async getCachedTestData(websiteId: string): Promise<TestCachePayload | null> {
    // First try the optimized lookup map if available
    const fastTestPathsKey = `cached_data:${websiteId}:test_paths`;
    const fastDomainsKey = `cached_data:${websiteId}:domains`;
    const [flattenedTests, domains] = await Promise.all([
      this.cacheService.get<{ [page_path: string]: { test_id: string, variants: TestVariant[] } }>(fastTestPathsKey),
      this.cacheService.get<string[]>(fastDomainsKey)
    ]);

    if (flattenedTests && domains && Object.keys(flattenedTests).length > 0) {
      // Convert flattened format to the expected payload format
      const testsMapping: { [page_path: string]: ActiveTest } = {};

      // Try to get test data in batch to minimize DB calls
      const testIds = Object.values(flattenedTests).map(test => test.test_id);
      const batchTestData = await this.query<any>(
        `SELECT * FROM tests WHERE test_id IN (${testIds.map(() => '?').join(',')}) AND (is_deleted = 'false' OR is_deleted = 0 OR is_deleted IS NULL)`,
        testIds
      );

      // Create a map for quick lookup
      const testDataMap = new Map();
      batchTestData.forEach(test => {
        testDataMap.set(test.test_id, test);
      });

      for (const path in flattenedTests) {
        const testData = flattenedTests[path];
        const fullTest = testDataMap.get(testData.test_id);

        testsMapping[path] = {
          test_id: testData.test_id,
          page_path: path,
          variants: testData.variants,
          // Use actual test data if available, otherwise use defaults
          website_id: fullTest?.website_id || websiteId,
          status: fullTest?.status || 'active',
          traffic_percentage: fullTest?.traffic_percentage || 100,
          variants_amount: testData.variants?.length || 0,
          name: fullTest?.name || '',
          test_type: fullTest?.test_type || '',
          created_at: fullTest?.created_at || '',
          is_deleted: fullTest?.is_deleted ? Boolean(fullTest.is_deleted) : false,
          full_url: fullTest?.full_url || ''
        };
      }
      return { domains, tests: testsMapping };
    }

    // Fallback to original cached data
    const cacheKey = `cached_data:${websiteId}:tests`;
    let cachePayload = await this.cacheService.get<TestCachePayload>(cacheKey);

    // Handle legacy cache format
    if (Array.isArray(cachePayload)) {
      const domainsKey = `cached_data:${websiteId}:domains`;
      const domains = await this.cacheService.get<string[]>(domainsKey) || [];

      // Convert to new format
      const testsMapping: { [page_path: string]: ActiveTest } = {};
      for (const test of cachePayload) {
        const normalizedPath = test.page_path.split('?')[0];
        testsMapping[normalizedPath] = test;
      }

      cachePayload = { domains, tests: testsMapping };

      // Update cache with new format
      await this.cacheService.set(cacheKey, cachePayload);
    }

    return cachePayload;
  }

  /**
   * Get a test variant to show based on traffic allocation - optimized version
   *
   * @param test The test to get a variant for
   * @param isTestMode Optional flag to bypass traffic allocation checks
   */
  getVariantToShow(test: ActiveTest, isTestMode: boolean = false): TestVariant | null {
    // Fast path with minimal branching and logging
    if (!test || !Array.isArray(test.variants) || test.variants.length === 0) {
      console.log(`[getVariantToShow] No variants available for test ${test?.test_id}`);
      return null;
    }

    console.log(`[getVariantToShow] Test ${test.test_id}: ${test.variants.length} variants, variants_amount setting: ${test.variants_amount}, traffic: ${test.traffic_percentage}%, testMode: ${isTestMode}`);

    // In test mode, always show a variant
    if (isTestMode) {
      const randomIndex = Math.floor(Math.random() * test.variants.length);
      const selectedVariant = test.variants[randomIndex];
      console.log(`[getVariantToShow] Test mode: selected variant ${selectedVariant.variant_id} (index ${randomIndex})`);
      return selectedVariant;
    }

    // Check traffic allocation using short-circuit evaluation
    const trafficPercentage = test.traffic_percentage ?? 0;
    const trafficRoll = Math.random();
    const trafficThreshold = trafficPercentage / 100;
    console.log(`[getVariantToShow] Traffic check: ${trafficRoll.toFixed(3)} vs ${trafficThreshold.toFixed(3)}`);

    if (trafficRoll >= trafficThreshold) {
      console.log(`[getVariantToShow] User excluded by traffic allocation (${trafficPercentage}%)`);
      return null;
    }

    // Use the database's variants_amount value as a ceiling
    const effectiveVariantsCount = Math.min(
      test.variants_amount || test.variants.length,
      test.variants.length
    );

    console.log(`[getVariantToShow] Effective variants count: ${effectiveVariantsCount} (max: ${test.variants_amount}, available: ${test.variants.length})`);

    // Random variant selection - prefer randomness over determinism for A/B testing
    const selectedIndex = Math.floor(Math.random() * effectiveVariantsCount);
    const selectedVariant = test.variants[selectedIndex] || null;

    if (selectedVariant) {
      console.log(`[getVariantToShow] Selected variant ${selectedVariant.variant_id} (index ${selectedIndex}/${effectiveVariantsCount})`);
    } else {
      console.log(`[getVariantToShow] No variant selected (index ${selectedIndex} out of bounds)`);
    }

    return selectedVariant;
  }

  /**
   * Get aggregated test data - uses Analytics Engine for active tests, database for inactive/old tests
   */
  async getAggregatedTestData(testId: string): Promise<any> {
    console.log('[TestService] ===============================');
    console.log('[TestService] 📊 Getting aggregated test data for test:', testId);
    console.log('[TestService] ===============================');

    // Get test details with project and website names
    const testWithNames = await this.queryFirst<any>(
      `SELECT 
        t.*,
        p.name as project_name,
        p.project_id as project_id,
        w.domain as website_name
       FROM tests t
       LEFT JOIN websites w ON t.website_id = w.website_id
       LEFT JOIN projects p ON w.project_id = p.project_id
       WHERE t.test_id = ? AND (t.is_deleted = 'false' OR t.is_deleted = 0 OR t.is_deleted IS NULL)`,
      [testId]
    );

    if (!testWithNames) {
      console.log('[TestService] ❌ Test not found in database:', testId);
      return null;
    }

    console.log('[TestService] ✅ Test found in database:', {
      test_id: testWithNames.test_id,
      name: testWithNames.name,
      status: testWithNames.status,
      test_type: testWithNames.test_type,
      old_test: testWithNames.old_test,
      website_id: testWithNames.website_id,
      project_id: testWithNames.project_id
    });

    // Get variants for the test
    const variants = await this.getVariantsByTestId(testId);
    console.log('[TestService] Test variants:', variants.map(v => ({
      variant_id: v.variant_id,
      name: v.name,
      page_path: v.page_path
    })));

    // Build the test object with variants
    const test = {
      ...testWithNames,
      is_deleted: Boolean(testWithNames.is_deleted),
      variants
    };

    // Determine data source based on test status and type
    const isOldTest = testWithNames.old_test === '1' || testWithNames.old_test === 1;
    const isInactiveTest = testWithNames.status === 'inactive';

    console.log('[TestService] Data source decision factors:', {
      isOldTest,
      isInactiveTest,
      status: testWithNames.status,
      old_test: testWithNames.old_test
    });

    // Use Analytics Engine for active/paused/in_progress tests (new system)
    // Use database for old/inactive tests only
    if (!isInactiveTest && !isOldTest) {
      console.log(`[TestService] 🔄 Using Analytics Engine for non-inactive test: ${testId}`);
      try {
        console.log('[TestService] 📞 CALLING Analytics Engine Service...');
        const analyticsData = await this.analyticsEngineService.getAggregatedTestData(testId);
        console.log('[TestService] 📥 Analytics Engine RESPONSE received:', {
          hasData: !!analyticsData,
          hasVariantStats: !!analyticsData?.variant_statistics,
          variantStatsLength: analyticsData?.variant_statistics?.length || 0,
          hasTimelineData: !!analyticsData?.timeline_data,
          timelineDataLength: analyticsData?.timeline_data?.length || 0,
          rawResponse: analyticsData
        });

        // Transform Analytics Engine data to match our expected format
        console.log('[TestService] 🔄 Starting transformation...');
        const transformedData = this.transformAnalyticsEngineData(analyticsData, test);
        console.log('[TestService] ✅ Transformation completed:', {
          hasGlobalStats: !!transformedData?.global_statistics,
          hasVariantStats: !!transformedData?.variant_statistics,
          variantStatsLength: transformedData?.variant_statistics?.length || 0,
          hasTimeline: !!transformedData?.data_timeline,
          timelineLength: transformedData?.data_timeline?.length || 0
        });
        console.log('[TestService] ✅ Transformation completed:', {
          hasGlobalStats: !!transformedData?.global_statistics,
          hasVariantStats: !!transformedData?.variant_statistics,
          variantStatsLength: transformedData?.variant_statistics?.length || 0,
          hasTimeline: !!transformedData?.data_timeline,
          timelineLength: transformedData?.data_timeline?.length || 0
        });
        console.log('[TestService] Transformed Analytics Engine data:', transformedData);

        // Add data source indicator
        transformedData.data_source = 'analytics_engine';
        transformedData.global_statistics.test_details = {
          ...test,
          page_path: test.page_path,
          full_url: test.full_url,
          name: test.name,
          status: test.status,
          test_type: test.test_type,
          traffic_percentage: test.traffic_percentage,
          description: test.description
        };

        console.log('[TestService] ✅ Successfully returning Analytics Engine data');
        console.log('[TestService] 📤 FINAL RESPONSE:', {
          dataSource: transformedData.data_source,
          globalImpressions: transformedData.global_statistics?.impressions || 0,
          globalConversions: transformedData.global_statistics?.conversions || 0,
          variantCount: transformedData.variant_statistics?.length || 0,
          timelineCount: transformedData.data_timeline?.length || 0
        });
        console.log('[TestService] ===============================');
        return transformedData;
      } catch (error) {
        console.error(`[TestService] ❌ Error getting Analytics Engine data for test ${testId}:`, error);
        console.log('[TestService] 🔄 Falling back to database method');
        // Fallback to database method if Analytics Engine fails
      }
    }

    const dataSource = isOldTest ? 'database (old test)' : 'database (inactive test)';
    console.log(`[TestService] 🔄 Using database for ${dataSource}: ${testId}`);

    // Use database for old tests or inactive tests (legacy system)
    const databaseResult = await this.getAggregatedTestDataFromDatabase(testId, test, variants, isOldTest);
    console.log('[TestService] ✅ Successfully returning database data');
    console.log('[TestService] ===============================');
    return databaseResult;
  }

  /**
   * Transform demographic data from Analytics Engine format to UI expected format
   */
  private transformDemographicData(
    impressionData: { [key: string]: number },
    conversionData: { [key: string]: number } = {}
  ): { [key: string]: { count: number; conversions: number; ctr: number } } {
    const transformed: { [key: string]: { count: number; conversions: number; ctr: number } } = {};

    // First, add all impression data
    Object.entries(impressionData).forEach(([key, count]) => {
      transformed[key] = {
        count: count || 0,
        conversions: 0,
        ctr: 0
      };
    });

    // Then, add conversion data and calculate CTR
    Object.entries(conversionData).forEach(([key, conversions]) => {
      if (!transformed[key]) {
        // If we have conversions for a demographic that had no impressions
        transformed[key] = {
          count: 0,
          conversions: conversions || 0,
          ctr: 0 // Can't calculate CTR without impressions
        };
      } else {
        // Add conversions to existing impression data
        transformed[key].conversions = conversions || 0;
        // Calculate CTR as percentage
        transformed[key].ctr = transformed[key].count > 0
          ? ((transformed[key].conversions / transformed[key].count) * 100)
          : 0;
      }
    });

    // Calculate CTR for demographics that have only impressions (no conversions)
    Object.keys(transformed).forEach(key => {
      if (transformed[key].conversions === 0 && transformed[key].count > 0) {
        transformed[key].ctr = 0;
      }
    });

    return transformed;
  }

  /**
   * Transform timeline data to include variant names
   */
  private transformTimelineData(timelineData: any[], variants: any[]): any[] {
    console.log('[TestService] ===============================');
    console.log('[TestService] 🔄 TRANSFORMING TIMELINE DATA');
    console.log('[TestService] ===============================');
    console.log('[TestService] Input timeline data:', {
      timelineDataLength: timelineData?.length || 0,
      variantsLength: variants?.length || 0,
      sampleTimelineEntry: timelineData?.[0] || null,
      sampleVariant: variants?.[0] || null,
      allVariantIds: variants?.map(v => v.variant_id) || [],
      timelineVariantIds: [...new Set(timelineData?.map(entry => entry.variant_id) || [])]
    });

    if (!timelineData || timelineData.length === 0) {
      console.log('[TestService] ❌ No timeline data to transform, returning empty array');
      console.log('[TestService] ===============================');
      return [];
    }

    console.log('[TestService] 📊 Processing timeline transformation...');
    const transformed = timelineData.map((entry, index) => {
      const variant = variants.find(v => v.variant_id === entry.variant_id);
      const result = {
        ...entry,
        variant_name: variant?.name || entry.variant_id
      };

      if (!variant) {
        console.log(`[TestService] ⚠️ Warning: No variant found for timeline entry ${entry.variant_id}`);
      }

      if (index < 5) {
        console.log(`[TestService] Timeline entry ${index}:`, {
          variant_id: result.variant_id,
          variant_name: result.variant_name,
          day: result.day,
          impressions: result.impressions,
          conversions: result.conversions,
          ctr: result.ctr
        });
      }

      return result;
    });

    console.log('[TestService] ✅ Timeline transformation complete:', {
      originalLength: timelineData.length,
      transformedLength: transformed.length,
      daysWithImpressions: transformed.filter(entry => entry.impressions > 0).length,
      daysWithConversions: transformed.filter(entry => entry.conversions > 0).length,
      daysWithZeros: transformed.filter(entry => entry.impressions === 0 && entry.conversions === 0).length,
      uniqueVariants: [...new Set(transformed.map(entry => entry.variant_id))].length,
      uniqueDays: [...new Set(transformed.map(entry => entry.day))].length,
      dateRange: transformed.length > 0 ? {
        firstDay: Math.min(...transformed.map(entry => entry.day)),
        lastDay: Math.max(...transformed.map(entry => entry.day))
      } : null
    });

    if (transformed.length > 0) {
      console.log('[TestService] 📊 Timeline sample (first 3):', transformed.slice(0, 3));
      console.log('[TestService] 📊 Timeline sample (last 3):', transformed.slice(-3));
    }
    console.log('[TestService] ===============================');

    return transformed;
  }

  /**
   * Transform Analytics Engine data to match expected format
   */
  private transformAnalyticsEngineData(analyticsData: any, test: any): any {
    console.log('[TestService] ===============================');
    console.log('[TestService] 🔄 TRANSFORMING ANALYTICS ENGINE DATA');
    console.log('[TestService] ===============================');
    console.log('[TestService] Input analytics data structure:', {
      hasVariantStatistics: !!analyticsData?.variant_statistics,
      variantStatsLength: analyticsData?.variant_statistics?.length || 0,
      hasTimelineData: !!analyticsData?.timeline_data,
      timelineDataLength: analyticsData?.timeline_data?.length || 0,
      timelineDataType: typeof analyticsData?.timeline_data,
      sampleTimelineEntry: analyticsData?.timeline_data?.[0] || null
    });

    if (!analyticsData?.variant_statistics) {
      console.log('[TestService] ❌ No variant statistics in Analytics Engine data, returning empty results');
      return {
        global_statistics: {
          impressions: 0,
          conversions: 0,
          linked_conversions: 0,
          avg_max_scroll_depth: 0,
          avg_time_on_page: 0,
          avg_time_since_impression: 0
        },
        variant_statistics: [],
        data_timeline: []
      };
    }

    console.log('[TestService] Processing variant statistics:', analyticsData.variant_statistics);

    const variantStats = analyticsData.variant_statistics.map((variant: any) => {
      const testVariant = test.variants?.find((v: any) => v.variant_id === variant.variant_id);
      const processedVariant = {
        variant_id: variant.variant_id,
        variant_name: testVariant?.name || variant.variant_id,
        name: testVariant?.name || variant.variant_id,
        full_url: testVariant?.full_url || '',
        impressions: variant.total_impressions || 0,
        conversions: variant.total_conversions || 0,
        conversion_rate: variant.conversion_rate || 0,
        avg_max_scroll_depth: variant.engagement_metrics?.avg_scroll_depth || 0,
        avg_time_on_page: variant.engagement_metrics?.avg_time_on_page || 0,
        avg_time_since_impression: variant.conversion_metrics?.avg_time_to_convert || 0,
        utm_sources: this.transformDemographicData(variant.utm_sources || {}, variant.conversion_demographics?.utm_sources || {}),
        utm_mediums: this.transformDemographicData(variant.utm_mediums || {}, variant.conversion_demographics?.utm_mediums || {}),
        utm_campaigns: this.transformDemographicData(variant.utm_campaigns || {}, variant.conversion_demographics?.utm_campaigns || {}),
        utm_terms: this.transformDemographicData(variant.utm_terms || {}, variant.conversion_demographics?.utm_terms || {}),
        utm_contents: this.transformDemographicData(variant.utm_contents || {}, variant.conversion_demographics?.utm_contents || {}),
        devices: this.transformDemographicData(variant.devices || {}, variant.conversion_demographics?.devices || {}),
        browsers: this.transformDemographicData(variant.browsers || {}, variant.conversion_demographics?.browsers || {}),
        os: this.transformDemographicData(variant.os || {}, variant.conversion_demographics?.os || {}),
        languages: this.transformDemographicData(variant.languages || {}, variant.conversion_demographics?.languages || {}),
        cities: this.transformDemographicData(variant.cities || {}, variant.conversion_demographics?.cities || {}),
        countries: this.transformDemographicData(variant.countries || {}, variant.conversion_demographics?.countries || {})
      };

      console.log(`[TestService] Processed variant ${variant.variant_id}:`, {
        name: processedVariant.name,
        impressions: processedVariant.impressions,
        conversions: processedVariant.conversions,
        conversion_rate: processedVariant.conversion_rate
      });

      return processedVariant;
    });

    // Calculate global statistics
    const globalImpressions = variantStats.reduce((sum: number, variant: any) => sum + variant.impressions, 0);
    const globalConversions = variantStats.reduce((sum: number, variant: any) => sum + variant.conversions, 0);

    const transformedResult = {
      global_statistics: {
        impressions: globalImpressions,
        conversions: globalConversions,
        linked_conversions: globalConversions,
        avg_max_scroll_depth: variantStats.length > 0 ?
          variantStats.reduce((sum: number, v: any) => sum + v.avg_max_scroll_depth, 0) / variantStats.length : 0,
        avg_time_on_page: variantStats.length > 0 ?
          variantStats.reduce((sum: number, v: any) => sum + v.avg_time_on_page, 0) / variantStats.length : 0,
        avg_time_since_impression: variantStats.length > 0 ?
          variantStats.reduce((sum: number, v: any) => sum + v.avg_time_since_impression, 0) / variantStats.length : 0
      },
      variant_statistics: variantStats,
      data_timeline: this.transformTimelineData(analyticsData?.timeline_data || [], test.variants) // Transform timeline data with variant names
    };

    console.log('[TestService] ✅ TRANSFORMATION COMPLETE');
    console.log('[TestService] Global stats:', transformedResult.global_statistics);
    console.log('[TestService] Timeline data length:', transformedResult.data_timeline.length);
    console.log('[TestService] Total variants processed:', variantStats.length);
    console.log('[TestService] ===============================');

    return transformedResult;
  }

  /**
   * Get aggregated test data from database (for old/inactive tests)
   */
  private async getAggregatedTestDataFromDatabase(testId: string, test: any, variants: TestVariant[], isOldTest: boolean): Promise<any> {
    // Get impression and conversion stats for each variant
    const variantStatistics = await Promise.all(
      variants.map(async (variant) => {
        // For all tests, first try to get aggregated data
        const aggregatedData = await this.queryFirst<any>(
          `SELECT 
            impressions,
            conversions,
            ctr,
            avg_max_scroll_depth,
            avg_time_on_page,
            utm_sources,
            utm_mediums,
            utm_campaigns,
            utm_terms,
            utm_contents,
            devices,
            os,
            languages,
            cities,
            countries,
            browsers,
            avg_time_since_impression
           FROM aggregated_variant_data 
           WHERE variant_id = ? AND test_id = ?`,
          [variant.variant_id, testId]
        );

        if (aggregatedData) {
          console.log(`[TestService] Using aggregated data for variant ${variant.variant_id}: ${aggregatedData.impressions} impressions, ${aggregatedData.conversions} conversions`);
          return {
            variant_id: variant.variant_id,
            variant_name: variant.name,
            name: variant.name,
            full_url: variant.full_url,
            impressions: aggregatedData.impressions || 0,
            conversions: aggregatedData.conversions || 0,
            conversion_rate: aggregatedData.ctr || 0,
            avg_max_scroll_depth: aggregatedData.avg_max_scroll_depth || 0,
            avg_time_on_page: aggregatedData.avg_time_on_page || 0,
            avg_time_since_impression: aggregatedData.avg_time_since_impression || 0,
            utm_sources: aggregatedData.utm_sources || {},
            utm_mediums: aggregatedData.utm_mediums || {},
            utm_campaigns: aggregatedData.utm_campaigns || {},
            utm_terms: aggregatedData.utm_terms || {},
            utm_contents: aggregatedData.utm_contents || {},
            devices: aggregatedData.devices || {},
            browsers: aggregatedData.browsers || {},
            os: aggregatedData.os || {},
            languages: aggregatedData.languages || {},
            cities: aggregatedData.cities || {},
            countries: aggregatedData.countries || {}
          };
        }

        // If no aggregated data exists, fall back to raw data
        console.log(`[TestService] No aggregated data found for variant ${variant.variant_id}, using raw data`);

        if (isOldTest) {
          // For old tests without aggregated data, return empty data
          return {
            variant_id: variant.variant_id,
            variant_name: variant.name,
            name: variant.name,
            full_url: variant.full_url,
            impressions: 0,
            conversions: 0,
            conversion_rate: 0,
            avg_max_scroll_depth: 0,
            avg_time_on_page: 0,
            avg_time_since_impression: 0,
            utm_sources: {},
            utm_mediums: {},
            utm_campaigns: {},
            utm_terms: {},
            utm_contents: {},
            devices: {},
            browsers: {},
            os: {},
            languages: {},
            cities: {},
            countries: {}
          };
        } else {
          // Get impression count
          const impressionCount = await this.queryFirst<{ count: number }>(
            'SELECT COUNT(*) as count FROM impressions WHERE variant_id = ?',
            [variant.variant_id]
          );

          // Get conversion count
          const conversionCount = await this.queryFirst<{ count: number }>(
            'SELECT COUNT(*) as count FROM conversions WHERE variant_id = ?',
            [variant.variant_id]
          );

          // Get UTM source breakdown
          const utmSources = await this.query<{ utm_source: string; count: number }>(
            'SELECT utm_source, COUNT(*) as count FROM impressions WHERE variant_id = ? AND utm_source IS NOT NULL GROUP BY utm_source',
            [variant.variant_id]
          );

          // Get device breakdown
          const devices = await this.query<{ device: string; count: number }>(
            'SELECT device, COUNT(*) as count FROM impressions WHERE variant_id = ? AND device IS NOT NULL GROUP BY device',
            [variant.variant_id]
          );

          // Get country breakdown
          const countries = await this.query<{ country: string; count: number }>(
            'SELECT country, COUNT(*) as count FROM impressions WHERE variant_id = ? AND country IS NOT NULL GROUP BY country',
            [variant.variant_id]
          );

          return {
            variant_id: variant.variant_id,
            variant_name: variant.name, // Add variant_name field that frontend expects
            name: variant.name,
            full_url: variant.full_url,
            impressions: impressionCount?.count || 0,
            conversions: conversionCount?.count || 0,
            conversion_rate: impressionCount?.count ?
              ((conversionCount?.count || 0) / impressionCount.count * 100) : 0,
            utm_sources: utmSources.reduce((acc, item) => ({ ...acc, [item.utm_source]: item.count }), {}),
            utm_mediums: {},
            utm_campaigns: {},
            utm_terms: {},
            utm_contents: {},
            devices: devices.reduce((acc, item) => ({ ...acc, [item.device]: item.count }), {}),
            browsers: {},
            os: {},
            languages: {},
            cities: {},
            countries: countries.reduce((acc, item) => ({ ...acc, [item.country]: item.count }), {})
          };
        }
      })
    );

    // Calculate global statistics from variant statistics
    const globalImpressions = variantStatistics.reduce((sum, variant) => sum + variant.impressions, 0);
    const globalConversions = variantStatistics.reduce((sum, variant) => sum + variant.conversions, 0);

    // Get timeline data
    let timelineData = [];
    if (isOldTest) {
      // For old tests, get timeline data from aggregated_timeline_data table
      timelineData = await this.query<any>(
        `SELECT 
          variant_id,
          day,
          impressions,
          conversions,
          ctr
         FROM aggregated_timeline_data 
         WHERE test_id = ?
         ORDER BY variant_id, day`,
        [testId]
      );
    }
    // For new tests, timeline data would come from real-time aggregation, which isn't implemented yet
    // so we'll return empty timeline for now

    return {
      data_source: 'database',
      global_statistics: {
        impressions: globalImpressions,
        conversions: globalConversions,
        linked_conversions: globalConversions, // For compatibility
        avg_max_scroll_depth: 0, // Default values since these columns don't exist yet
        avg_time_on_page: 0,
        avg_time_since_impression: 0,
        test_details: {
          ...test,
          // Ensure key fields are properly included
          page_path: test.page_path,
          full_url: test.full_url,
          name: test.name,
          status: test.status,
          test_type: test.test_type,
          traffic_percentage: test.traffic_percentage,
          description: test.description
        }
      },
      variant_statistics: variantStatistics,
      data_timeline: timelineData
    };
  }

  /**
   * Check if a user should see a test based on targeting rules
   */
  async shouldShowTest(
    testId: string,
    context: TargetingEvaluationContext
  ): Promise<{ should_show: boolean; reason: string }> {
    try {
      const result = await this.targetingService.evaluateTargeting(testId, context);
      return {
        should_show: result.should_show_test,
        reason: result.evaluation_reason
      };
    } catch (error) {
      console.error('Error checking targeting rules:', error);
      // Default to showing test if there's an error
      return {
        should_show: true,
        reason: 'Error evaluating targeting rules - defaulting to show'
      };
    }
  }

  /**
   * Update website cache with complete test and variant data
   * This method replicates the logic from updateCache route but runs directly
   */
  private async updateWebsiteCacheWithVariants(websiteId: string): Promise<void> {
    try {
      console.log(`[TestService] Updating website cache with variants for: ${websiteId}`);

      interface TestWithVariantRow {
        domain: string;
        test_id?: string;
        page_path?: string;
        name?: string;
        traffic_percentage?: number;
        status?: string;
        test_type?: string;
        variants_amount?: number;
        created_at?: string;
        full_url?: string;
        frozen?: string;
        variant_id?: string;
        variant_name?: string;
        variant_full_url?: string;
        variant_page_path?: string;
      }

      // Single optimized query to get website data with tests and variants
      const testsWithVariants = await this.query<TestWithVariantRow>(
        `SELECT 
          w.domain,
          t.test_id, t.page_path, t.name, t.traffic_percentage, t.status, 
          t.test_type, t.variants_amount, t.created_at, t.full_url, t.frozen,
          tv.variant_id, tv.name as variant_name, tv.full_url as variant_full_url, tv.page_path as variant_page_path
        FROM websites w
        LEFT JOIN tests t ON w.website_id = t.website_id 
          AND t.status IN ('active', 'in progress') 
          AND t.is_deleted = 0
        LEFT JOIN test_variants tv ON t.test_id = tv.test_id
        WHERE w.website_id = ?
        ORDER BY t.test_id`,
        [websiteId]
      );

      if (!testsWithVariants || testsWithVariants.length === 0) {
        console.warn(`[TestService] No data found for website: ${websiteId}`);
        return;
      }

      const rawDomain = testsWithVariants[0].domain;
      const normalizedDomain = rawDomain.startsWith('www.') ? rawDomain.substring(4) : rawDomain;
      const domains = [normalizedDomain];

      // Group tests and variants efficiently
      const testsMapping: { [page_path: string]: any } = {};
      const testGroups = new Map<string, any>();

      testsWithVariants.forEach((row) => {
        // Skip rows without test data (website exists but no active tests)
        if (!row.test_id) return;

        if (!testGroups.has(row.test_id)) {
          testGroups.set(row.test_id, {
            test_id: row.test_id,
            website_id: websiteId,
            page_path: row.page_path || '',
            name: row.name || '',
            traffic_percentage: row.traffic_percentage || 100,
            status: row.status || '',
            test_type: row.test_type || '',
            variants_amount: row.variants_amount || 0,
            created_at: row.created_at || '',
            is_deleted: false,
            full_url: row.full_url || '',
            frozen: row.frozen,
            variants: [],
          });
        }

        if (row.variant_id) {
          const test = testGroups.get(row.test_id);
          if (test) {
            test.variants.push({
              variant_id: row.variant_id,
              name: row.variant_name || '',
              full_url: row.variant_full_url || '',
              page_path: row.variant_page_path || '',
            });
          }
        }
      });

      // Build tests mapping
      testGroups.forEach((test) => {
        testsMapping[test.page_path] = test;
      });

      console.log(`[TestService] Website ${websiteId} (${normalizedDomain}) has ${testGroups.size} active tests`);

      // Build the payload containing domain information and tests mapping
      const payload = {
        website_id: websiteId,
        domain: normalizedDomain,
        domains,
        tests: testsMapping,
      };

      // Cache operations
      const cacheOperations = [
        this.env.exredis.put(`cached_data:${websiteId}:tests`, JSON.stringify(payload), { expirationTtl: 7200 }),
        this.env.exredis.put(`cached_data:${websiteId}:domains`, JSON.stringify(domains), { expirationTtl: 86400 }),
      ];

      // Add flattened test paths cache if there are tests
      if (Object.keys(testsMapping).length > 0) {
        const flattenedTests: { [key: string]: any } = {};
        Object.keys(testsMapping).forEach((path) => {
          const test = testsMapping[path];
          flattenedTests[path] = {
            test_id: test.test_id,
            variants: test.variants || []
          };
        });

        cacheOperations.push(
          this.env.exredis.put(`cached_data:${websiteId}:test_paths`, JSON.stringify(flattenedTests), { expirationTtl: 7200 })
        );
      }

      await Promise.all(cacheOperations);
      console.log(`[TestService] Cache updated for website ${websiteId} with ${testGroups.size} tests and variants`);

    } catch (error) {
      console.error(`[TestService] Error updating cache with variants for website ${websiteId}:`, error);
    }
  }
}