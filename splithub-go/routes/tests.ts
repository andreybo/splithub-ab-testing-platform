// routes/tests.ts
import { Env } from '../src/types';
import { TestService } from '../src/services/testService';
import { TargetingService } from '../src/services/targetingService';
import { DatabaseService, formatDateForD1 } from '../src/services/databaseService';
import { Test, TestVariant, TestCreate, TestUpdate, VariantCreate, VariantUpdate } from '../src/models';

export async function handleTestsRequest(request: Request, env: Env): Promise<Response> {
    const testService = new TestService(env);
    const targetingService = new TargetingService(env);
    const dbService = new DatabaseService(env);
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;

    function errorResponse(msg: string, status = 400): Response {
        return new Response(JSON.stringify({ detail: msg }), { status, headers: { 'Content-Type': 'application/json' } });
    }

    if (pathname.startsWith("/api/tests")) {
        // Check for targeting rules endpoints first (most specific)
        const targetingRulesEvaluateMatch = pathname.match(/^\/api\/tests\/([^/]+)\/targeting-rules\/evaluate$/);
        if (targetingRulesEvaluateMatch && method === "POST") {
            const test_id = targetingRulesEvaluateMatch[1];
            const body: any = await request.json();
            if (!body.context) {
                return errorResponse("Evaluation context is required", 400);
            }
            try {
                const result = await targetingService.evaluateTargeting(test_id, body.context);
                return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
            } catch (error) {
                console.error('Error evaluating targeting rules:', error);
                return errorResponse("Failed to evaluate targeting rules", 500);
            }
        }

        const targetingRulesMatch = pathname.match(/^\/api\/tests\/([^/]+)\/targeting-rules$/);
        if (targetingRulesMatch) {
            const test_id = targetingRulesMatch[1];
            if (method === "GET") {
                try {
                    const rules = await targetingService.getTargetingRules(test_id);
                    if (!rules) {
                        return new Response(JSON.stringify({ rules: [], default_behavior: 'include' }), {
                            headers: { 'Content-Type': 'application/json' }
                        });
                    }
                    return new Response(JSON.stringify(rules), { headers: { 'Content-Type': 'application/json' } });
                } catch (error) {
                    console.error('Error fetching targeting rules:', error);
                    return errorResponse("Failed to fetch targeting rules", 500);
                }
            } else if (method === "POST") {
                const body: any = await request.json();
                if (!body.rules || !Array.isArray(body.rules)) {
                    return errorResponse("Rules array is required", 400);
                }
                try {
                    const savedRules = await targetingService.saveTargetingRules(test_id, body.rules);
                    return new Response(JSON.stringify({
                        message: 'Targeting rules saved successfully',
                        rules: savedRules
                    }), { headers: { 'Content-Type': 'application/json' } });
                } catch (error) {
                    console.error('Error saving targeting rules:', error);
                    return errorResponse("Failed to save targeting rules", 500);
                }
            }
        }

        // Check for /api/tests/update endpoint
        const updateMatch = pathname.match(/^\/api\/tests\/update$/);
        if (updateMatch && method === "POST") {
            const body: any = await request.json();
            if (!body.test_id) {
                return errorResponse("test_id is required", 400);
            }
            try {
                // Handle test and variants update
                const testData = {
                    start_date: body.start_date,
                    end_date: body.end_date,
                    status: body.status,
                    traffic_percentage: body.traffic_percentage,
                    impression_limit: body.impression_limit,
                    frozen: body.frozen,
                    description: body.description
                };

                // Update the test
                const updatedTest = await testService.updateTest(body.test_id, testData);

                // Update variants if provided
                if (body.variants && Array.isArray(body.variants)) {
                    console.log(`[TestsRoute] Processing ${body.variants.length} variants for test ${body.test_id}`);

                    for (const variant of body.variants) {
                        console.log(`[TestsRoute] Processing variant:`, {
                            variant_id: variant.variant_id,
                            name: variant.name,
                            full_url: variant.full_url,
                            page_path: variant.page_path
                        });

                        if (variant.variant_id) {
                            // Update existing variant (without updated_at to avoid errors)
                            console.log(`[TestsRoute] Updating existing variant: ${variant.variant_id}`);
                            await dbService.write(
                                'UPDATE test_variants SET name = ?, full_url = ?, page_path = ? WHERE variant_id = ?',
                                [variant.name, variant.full_url, variant.page_path, variant.variant_id]
                            );
                        } else {
                            // Create new variant
                            console.log(`[TestsRoute] Creating new variant for test: ${body.test_id}`);
                            const newVariant = await testService.createTestVariant({
                                test_id: body.test_id,
                                name: variant.name,
                                full_url: variant.full_url,
                                page_path: variant.page_path
                            });
                            console.log(`[TestsRoute] Created new variant with ID: ${newVariant.variant_id}`);
                        }
                    }
                }

                // Delete variants if specified
                if (body.variants_to_delete && Array.isArray(body.variants_to_delete)) {
                    for (const variantId of body.variants_to_delete) {
                        await dbService.write('DELETE FROM test_variants WHERE variant_id = ?', [variantId]);
                    }
                }

                return new Response(JSON.stringify({
                    message: 'Test updated successfully',
                    test: updatedTest
                }), { headers: { 'Content-Type': 'application/json' } });
            } catch (error) {
                console.error('Error updating test:', error);
                const errorMessage = error instanceof Error ? error.message : "Failed to update test";
                return errorResponse(errorMessage, 500);
            }
        }

        // Check for /api/tests/force-stop endpoint
        const forceStopMatch = pathname.match(/^\/api\/tests\/([^/]+)\/force-stop$/);
        if (forceStopMatch && method === "POST") {
            const test_id = forceStopMatch[1];
            console.log(`[TestsRoute] Force stopping test: ${test_id}`);

            try {
                const { TestLifecycleService } = await import('../src/services/scheduler/testLifecycleService');
                const testLifecycleService = new TestLifecycleService(env);

                const success = await testLifecycleService.stopSpecificTest(test_id);

                if (success) {
                    return new Response(JSON.stringify({
                        message: 'Test stopped successfully',
                        test_id: test_id
                    }), { headers: { 'Content-Type': 'application/json' } });
                } else {
                    return errorResponse("Test not found or cannot be stopped", 404);
                }
            } catch (error) {
                console.error('Error force stopping test:', error);
                const errorMessage = error instanceof Error ? error.message : "Failed to stop test";
                return errorResponse(errorMessage, 500);
            }
        }

        // Check for /api/tests/clean-aggregation endpoint
        const cleanAggregationMatch = pathname.match(/^\/api\/tests\/([^/]+)\/clean-aggregation$/);
        if (cleanAggregationMatch && method === "POST") {
            const test_id = cleanAggregationMatch[1];
            console.log(`[TestsRoute] 🧹 Cleaning corrupted aggregation data for test: ${test_id}`);

            try {
                // Clean up corrupted aggregation data
                const dbService = new DatabaseService(env);

                // Delete corrupted aggregated data
                await dbService.query(
                    `DELETE FROM aggregated_variant_data WHERE test_id = ?`,
                    [test_id]
                );
                await dbService.query(
                    `DELETE FROM aggregated_timeline_data WHERE test_id = ?`,
                    [test_id]
                );
                await dbService.query(
                    `DELETE FROM aggregated_test_data WHERE test_id = ?`,
                    [test_id]
                );

                // Reset aggregation timestamp to force fresh aggregation
                await dbService.query(
                    `UPDATE tests SET last_aggregated = NULL WHERE test_id = ?`,
                    [test_id]
                );

                console.log(`[TestsRoute] ✅ Successfully cleaned aggregation data for test: ${test_id}`);

                return new Response(JSON.stringify({
                    success: true,
                    message: 'Corrupted aggregation data cleaned successfully',
                    test_id: test_id,
                    cleaned: {
                        aggregated_variant_data: 'cleared',
                        aggregated_timeline_data: 'cleared',
                        aggregated_test_data: 'cleared',
                        last_aggregated: 'reset'
                    }
                }), { headers: { 'Content-Type': 'application/json' } });

            } catch (error) {
                console.error('[TestsRoute] ❌ Error cleaning aggregation data:', error);
                const errorMessage = error instanceof Error ? error.message : "Failed to clean aggregation data";
                return errorResponse(errorMessage, 500);
            }
        }

        // Check for specific endpoints first (longer paths)
        // Debug endpoint for Analytics Engine - detailed debugging
        const debugAnalyticsMatch = pathname.match(/^\/api\/tests\/([^/]+)\/debug-analytics$/);
        if (debugAnalyticsMatch && method === "GET") {
            const test_id = debugAnalyticsMatch[1];
            console.log('[TestsRoute] 🔍 DEBUG: Detailed Analytics Engine analysis for test:', test_id);

            try {
                const analyticsEngineService = new (require('../src/services/analyticsEngineService')).AnalyticsEngineService(env);

                // 1. Check raw impression data
                const impressionQuery = `
                    SELECT 
                        blob1 as event_type,
                        blob2 as test_id,
                        blob3 as variant_id,
                        blob4 as country,
                        blob5 as device,
                        blob6 as os,
                        blob7 as browser,
                        double1 as impression_count,
                        double2 as engagement_score,
                        double3 as time_on_page,
                        double4 as scroll_depth,
                        _sample_interval,
                        timestamp
                    FROM splithub
                    WHERE blob2 = '${test_id}' AND blob1 = 'impression'
                    ORDER BY timestamp DESC
                    LIMIT 10
                `;

                // 2. Check conversion data
                const conversionQuery = `
                    SELECT 
                        blob1 as event_type,
                        blob2 as test_id,
                        blob3 as variant_id,
                        double1 as conversion_count,
                        double5 as time_to_convert,
                        _sample_interval,
                        timestamp
                    FROM splithub
                    WHERE blob1 = 'conversion'
                    ORDER BY timestamp DESC
                    LIMIT 10
                `;

                // 3. Check NULL behavior (no COALESCE since it's not supported)
                const nullTestQuery = `
                    SELECT 
                        blob3 as variant_id,
                        blob4 as country,
                        blob5 as device,
                        double1 as impression_count,
                        blob4 as raw_country,
                        blob5 as raw_device,
                        double1 as raw_impression_count,
                        _sample_interval
                    FROM splithub
                    WHERE blob2 = '${test_id}' AND blob1 = 'impression'
                    LIMIT 5
                `;

                // 4. Check aggregation logic
                const aggregationQuery = `
                    SELECT 
                        blob3 as variant_id,
                        blob4 as country,
                        blob5 as device,
                        double1 as impression_count,
                        _sample_interval
                    FROM splithub
                    WHERE blob2 = '${test_id}' AND blob1 = 'impression'
                `;

                const [impressionResult, conversionResult, nullResult, aggregationResult] = await Promise.all([
                    analyticsEngineService.executeQuery(impressionQuery),
                    analyticsEngineService.executeQuery(conversionQuery),
                    analyticsEngineService.executeQuery(nullTestQuery),
                    analyticsEngineService.executeQuery(aggregationQuery)
                ]);

                // Manual aggregation test with NULL handling
                const manualAggregation: { [key: string]: { total_impressions: number; countries: { [key: string]: number }; devices: { [key: string]: number } } } = {};
                if (aggregationResult && aggregationResult.data) {
                    aggregationResult.data.forEach((row: any) => {
                        const variantId = row.variant_id || 'unknown';
                        const country = row.country || 'Unknown';
                        const device = row.device || 'Unknown';
                        const impressionCount = parseInt(row.impression_count) || 1;
                        const sampleInterval = parseInt(row._sample_interval) || 1;
                        const weight = impressionCount * sampleInterval;

                        if (!manualAggregation[variantId]) {
                            manualAggregation[variantId] = {
                                total_impressions: 0,
                                countries: {},
                                devices: {}
                            };
                        }

                        manualAggregation[variantId].total_impressions += weight;
                        if (country !== 'Unknown') {
                            manualAggregation[variantId].countries[country] = (manualAggregation[variantId].countries[country] || 0) + weight;
                        }
                        if (device !== 'Unknown') {
                            manualAggregation[variantId].devices[device] = (manualAggregation[variantId].devices[device] || 0) + weight;
                        }
                    });
                }

                return new Response(JSON.stringify({
                    test_id,
                    debug_results: {
                        impression_data: impressionResult,
                        conversion_data: conversionResult,
                        null_test: nullResult,
                        aggregation_data: aggregationResult,
                        manual_aggregation: manualAggregation
                    },
                    analysis: {
                        impression_count: impressionResult?.data?.length || 0,
                        conversion_count: conversionResult?.data?.length || 0,
                        has_countries: aggregationResult?.data?.some((row: any) => row.country && row.country !== 'Unknown') || false,
                        has_devices: aggregationResult?.data?.some((row: any) => row.device && row.device !== 'Unknown') || false,
                        sample_intervals: aggregationResult?.data?.map((row: any) => row._sample_interval) || []
                    },
                    timestamp: new Date().toISOString()
                }), { headers: { 'Content-Type': 'application/json' } });
            } catch (error) {
                return new Response(JSON.stringify({
                    test_id,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    stack: error instanceof Error ? error.stack : undefined,
                    timestamp: new Date().toISOString()
                }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // Test endpoint to write sample data to Analytics Engine
        const testWriteMatch = pathname.match(/^\/api\/tests\/([^/]+)\/test-write-analytics$/);
        if (testWriteMatch && method === "POST") {
            const test_id = testWriteMatch[1];
            console.log('[TestsRoute] 🔍 Test writing to Analytics Engine for test:', test_id);

            try {
                const analyticsEngineService = new (require('../src/services/analyticsEngineService')).AnalyticsEngineService(env);

                // Write a test impression
                await analyticsEngineService.logImpression({
                    test_id: test_id,
                    variant_id: 'test-variant',
                    country: 'US',
                    device: 'desktop',
                    os: 'Windows',
                    browser: 'Chrome',
                    city: 'New York',
                    language: 'en-US',
                    ip_address: '127.0.0.1'
                });

                return new Response(JSON.stringify({
                    test_id,
                    message: 'Test impression logged successfully',
                    timestamp: new Date().toISOString()
                }), { headers: { 'Content-Type': 'application/json' } });
            } catch (error) {
                return new Response(JSON.stringify({
                    test_id,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    stack: error instanceof Error ? error.stack : undefined,
                    timestamp: new Date().toISOString()
                }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        const aggregatedMatch = pathname.match(/^\/api\/tests\/([^/]+)\/aggregated-data-with-ips$/);
        if (aggregatedMatch && method === "GET") {
            const test_id = aggregatedMatch[1];
            console.log('[TestsRoute] ===============================');
            console.log('[TestsRoute] 📊 Handling aggregated data request for test:', test_id);
            console.log('[TestsRoute] Request URL:', request.url);
            console.log('[TestsRoute] ===============================');

            try {
                const data = await testService.getAggregatedTestData(test_id);

                if (!data) {
                    console.log('[TestsRoute] ❌ No data returned from testService');
                    return errorResponse("Test not found", 404);
                }

                console.log('[TestsRoute] ✅ Successfully retrieved aggregated data');
                console.log('[TestsRoute] Response summary:', {
                    data_source: data.data_source,
                    global_impressions: data.global_statistics?.impressions || 0,
                    global_conversions: data.global_statistics?.conversions || 0,
                    variants_count: data.variant_statistics?.length || 0
                });
                console.log('[TestsRoute] ===============================');

                return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
            } catch (error) {
                console.error('[TestsRoute] ❌ Error getting aggregated data:', error);
                return errorResponse("Internal server error", 500);
            }
        }

        // Check for basic test endpoints
        const testMatch = pathname.match(/^\/api\/tests\/([^/]+)$/);
        if (testMatch) {
            const test_id = testMatch[1];
            if (method === "GET") {
                const test = await testService.getTestById(test_id);
                if (!test) return errorResponse("Test not found", 404);
                return new Response(JSON.stringify(test), { headers: { 'Content-Type': 'application/json' } });
            } else if (method === "PUT") {
                const body = await request.json() as TestUpdate;
                const updatedTest = await testService.updateTest(test_id, body);
                return new Response(JSON.stringify(updatedTest), { headers: { 'Content-Type': 'application/json' } });
            } else if (method === "DELETE") {
                await testService.deleteTest(test_id);
                return new Response(JSON.stringify({ message: "Test deleted successfully" }), { headers: { 'Content-Type': 'application/json' } });
            }
        } else {
            if (method === "GET") {
                const website_id = url.searchParams.get("website_id");
                if (!website_id) return errorResponse("website_id is required");
                const tests = await testService.getTestsByWebsiteId(website_id);
                return new Response(JSON.stringify(tests), { headers: { 'Content-Type': 'application/json' } });
            } else if (method === "POST") {
                const body = await request.json() as TestCreate;
                const newTest = await testService.createTest(body);
                return new Response(JSON.stringify(newTest), { status: 201, headers: { 'Content-Type': 'application/json' } });
            }
        }
    }

    if (pathname.startsWith("/api/test_variants")) {
        const variantMatch = pathname.match(/^\/api\/test_variants\/([^/]+)$/);
        if (variantMatch) {
            const variant_id = variantMatch[1];
            if (method === "PUT") {
                const body = await request.json() as VariantUpdate;

                // Safe update - only update specific fields to avoid column issues
                const updateFields = [];
                const values = [];

                if (body.name !== undefined) {
                    updateFields.push('name = ?');
                    values.push(body.name);
                }
                if (body.full_url !== undefined) {
                    updateFields.push('full_url = ?');
                    values.push(body.full_url);
                }
                if (body.page_path !== undefined) {
                    updateFields.push('page_path = ?');
                    values.push(body.page_path);
                }

                if (updateFields.length > 0) {
                    values.push(variant_id);
                    await dbService.write(`UPDATE test_variants SET ${updateFields.join(', ')} WHERE variant_id = ?`, values);
                }

                const updatedVariant = await dbService.queryFirst('SELECT * FROM test_variants WHERE variant_id = ?', [variant_id]);
                return new Response(JSON.stringify(updatedVariant), { headers: { 'Content-Type': 'application/json' } });
            } else if (method === "DELETE") {
                await dbService.write('DELETE FROM test_variants WHERE variant_id = ?', [variant_id]);
                return new Response(JSON.stringify({ message: "Variant deleted successfully" }), { headers: { 'Content-Type': 'application/json' } });
            }
        } else {
            if (method === "GET") {
                const test_id = url.searchParams.get("test_id");
                if (!test_id) return errorResponse("test_id is required");
                const variants = await testService.getVariantsByTestId(test_id);
                return new Response(JSON.stringify(variants), { headers: { 'Content-Type': 'application/json' } });
            } else if (method === "POST") {
                const body = await request.json() as VariantCreate;
                const newVariant = await testService.createTestVariant(body);
                return new Response(JSON.stringify(newVariant), { status: 201, headers: { 'Content-Type': 'application/json' } });
            }
        }
    }

    return new Response("Not Found", { status: 404 });
}