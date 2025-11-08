// routes/diagnostics.ts
import { Env } from '../src/types';
import { AnalyticsEngineService } from '../src/services/analytics/analyticsEngineService';
import { DatabaseService } from '../src/services/databaseService';

/**
 * Get Analytics Engine data for a specific test
 */
export async function handleGetAnalyticsData(request: Request, env: Env): Promise<Response> {
  // Check authorization
  const authHeader = request.headers.get('Authorization');
  const apiKey = env.AGGREGATION_API_KEY;

  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return new Response(JSON.stringify({ detail: "Unauthorized" }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const url = new URL(request.url);
  const testId = url.pathname.split('/').pop();

  if (!testId) {
    return new Response(JSON.stringify({ error: "Test ID is required" }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const analyticsService = new AnalyticsEngineService(env);
    const data = await analyticsService.getAggregatedTestData(testId);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[Diagnostics] Error getting analytics data:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Get stored aggregated data from database for a specific test
 */
export async function handleGetDatabaseData(request: Request, env: Env): Promise<Response> {
  // Check authorization
  const authHeader = request.headers.get('Authorization');
  const apiKey = env.AGGREGATION_API_KEY;

  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return new Response(JSON.stringify({ detail: "Unauthorized" }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const url = new URL(request.url);
  const testId = url.pathname.split('/').pop();

  if (!testId) {
    return new Response(JSON.stringify({ error: "Test ID is required" }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const dbService = new DatabaseService(env);

    // Get aggregated variant data
    const variantData = await dbService.query<{ variant_id: string; impressions: number; conversions: number; updated_at: string }>(
      `SELECT variant_id, impressions, conversions, updated_at 
       FROM aggregated_variant_data 
       WHERE test_id = ? 
       ORDER BY variant_id`,
      [testId]
    );

    // Get test spent_impressions
    const testData = await dbService.queryFirst<{ test_id: string; spent_impressions: number; last_aggregated: string; status: string }>(
      `SELECT test_id, spent_impressions, last_aggregated, status 
       FROM tests 
       WHERE test_id = ?`,
      [testId]
    );

    return new Response(JSON.stringify({
      test: testData,
      variants: variantData
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[Diagnostics] Error getting database data:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Compare Analytics Engine vs Database data for a specific test
 */
export async function handleCompareData(request: Request, env: Env): Promise<Response> {
  // Check authorization
  const authHeader = request.headers.get('Authorization');
  const apiKey = env.AGGREGATION_API_KEY;

  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return new Response(JSON.stringify({ detail: "Unauthorized" }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const url = new URL(request.url);
  const testId = url.pathname.split('/').pop();

  if (!testId) {
    return new Response(JSON.stringify({ error: "Test ID is required" }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const analyticsService = new AnalyticsEngineService(env);
    const dbService = new DatabaseService(env);

    // Get data from both sources
    const [analyticsData, dbData] = await Promise.all([
      analyticsService.getAggregatedTestData(testId),
      Promise.all([
        dbService.query<{ variant_id: string; impressions: number; conversions: number; updated_at: string }>(
          `SELECT variant_id, impressions, conversions, updated_at 
           FROM aggregated_variant_data 
           WHERE test_id = ? 
           ORDER BY variant_id`,
          [testId]
        ),
        dbService.queryFirst<{ test_id: string; spent_impressions: number; last_aggregated: string; status: string }>(
          `SELECT test_id, spent_impressions, last_aggregated, status 
           FROM tests 
           WHERE test_id = ?`,
          [testId]
        )
      ])
    ]);

    const [variantData, testData] = dbData;

    // Compare data
    const comparison = {
      test_id: testId,
      test_status: testData?.status,
      test_spent_impressions: testData?.spent_impressions || 0,
      test_last_aggregated: testData?.last_aggregated,
      analytics_total_impressions: 0,
      variants: [] as any[]
    };

    if (analyticsData?.variant_statistics) {
      for (const analyticsVariant of analyticsData.variant_statistics) {
        const storedVariant = variantData.find(v => v.variant_id === analyticsVariant.variant_id);

        const analyticsImpressions = analyticsVariant.total_impressions || 0;
        const storedImpressions = storedVariant?.impressions || 0;
        const newImpressions = Math.max(0, analyticsImpressions - storedImpressions);

        comparison.analytics_total_impressions += analyticsImpressions;

        comparison.variants.push({
          variant_id: analyticsVariant.variant_id,
          analytics_impressions: analyticsImpressions,
          analytics_conversions: analyticsVariant.total_conversions || 0,
          stored_impressions: storedImpressions,
          stored_conversions: storedVariant?.conversions || 0,
          new_impressions: newImpressions,
          new_conversions: Math.max(0, (analyticsVariant.total_conversions || 0) - (storedVariant?.conversions || 0)),
          last_updated: storedVariant?.updated_at
        });
      }
    }

    return new Response(JSON.stringify(comparison), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[Diagnostics] Error comparing data:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
