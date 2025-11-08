// src/routes/impressionBlocking.ts
import { Env } from '../src/types';
import { ImpressionBlockingService } from '../src/services/impressionBlockingService';
import { SchedulerService } from '../src/services/schedulerService';

interface BlockingRequest {
  website_id: string;
  page_path?: string;
  action?: 'check' | 'force_update' | 'stats';
}

/**
 * Handler for impression blocking control requests
 */
export async function handleImpressionBlockingRequest(request: Request, env: Env): Promise<Response> {
  // Handle CORS preflight request
  if (request.method === 'OPTIONS') {
    const origin = request.headers.get('Origin');

    // Define allowed origins
    const allowedOrigins = [
      'http://localhost:3000',
      'https://app.splithub.io',
      'http://127.0.0.1:3000'
    ];

    // Determine the CORS origin to use
    let corsOrigin = allowedOrigins[0]; // Default

    if (origin) {
      // Check if origin is in allowed list or is localhost
      if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        corsOrigin = origin;
      }
    }

    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin'
      }
    });
  }

  const blockingService = new ImpressionBlockingService(env);
  const schedulerService = new SchedulerService(env);

  try {
    if (request.method === 'GET') {
      // Get blocking statistics
      const stats = await blockingService.getBlockingStats();
      return corsResponse(
        JSON.stringify({
          success: true,
          data: stats
        }),
        200,
        request.headers.get('Origin') ?? undefined
      );
    }

    if (request.method === 'POST') {
      const body = await request.json() as BlockingRequest;

      if (!body.website_id) {
        return corsResponse(
          JSON.stringify({
            success: false,
            error: 'website_id is required'
          }),
          400,
          request.headers.get('Origin') ?? undefined
        );
      }

      switch (body.action) {
        case 'check': {
          // Check blocking status for domain/page
          const result = await blockingService.shouldBlockImpression(
            body.website_id,
            body.page_path || '',
            false,
            false
          );

          const domainStatus = await schedulerService.isDomainBlocked(body.website_id);
          const pathValid = body.page_path ?
            await schedulerService.isPagePathValid(body.website_id, body.page_path) : null;

          return corsResponse(
            JSON.stringify({
              success: true,
              data: {
                should_block: result.shouldBlock,
                reason: result.reason,
                domain_blocked: domainStatus.blocked,
                domain_block_reason: domainStatus.reason,
                page_path_valid: pathValid,
                checked_at: new Date().toISOString()
              }
            }),
            200,
            request.headers.get('Origin') ?? undefined
          );
        }

        case 'force_update': {
          // Force update blocking for domain
          await blockingService.forceUpdateDomainBlocking(body.website_id);

          // Run blocking list update
          const schedulerResults = await schedulerService.runScheduledTasks();

          return corsResponse(
            JSON.stringify({
              success: true,
              message: 'Domain blocking updated successfully',
              scheduler_results: schedulerResults
            }),
            200,
            request.headers.get('Origin') ?? undefined
          );
        }

        case 'stats': {
          // Detailed statistics for specific domain
          const detailedStats = await getDetailedBlockingStats(env, body.website_id);

          return corsResponse(
            JSON.stringify({
              success: true,
              data: detailedStats
            }),
            200,
            request.headers.get('Origin') ?? undefined
          );
        }

        default:
          return corsResponse(
            JSON.stringify({
              success: false,
              error: 'Invalid action. Supported actions: check, force_update, stats'
            }),
            400,
            request.headers.get('Origin') ?? undefined
          );
      }
    }

    return corsResponse(
      JSON.stringify({
        success: false,
        error: 'Method not allowed'
      }),
      405,
      request.headers.get('Origin') ?? undefined
    );

  } catch (error) {
    console.error('[ImpressionBlocking] Error handling request:', error);
    return corsResponse(
      JSON.stringify({
        success: false,
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      }),
      500,
      request.headers.get('Origin') ?? undefined
    );
  }
}

/**
 * Get detailed blocking statistics for domain
 */
async function getDetailedBlockingStats(env: Env, websiteId: string): Promise<any> {
  try {
    const blockingService = new ImpressionBlockingService(env);
    const schedulerService = new SchedulerService(env);

    // Check domain blocking status
    const domainStatus = await schedulerService.isDomainBlocked(websiteId);

    // Get data from cache
    const [
      cachedTests,
      validPaths,
      domains
    ] = await Promise.all([
      env.exredis.get(`cached_data:${websiteId}:tests`),
      env.exredis.get(`valid_paths:${websiteId}`),
      env.exredis.get(`cached_data:${websiteId}:domains`)
    ]);

    let testsData = null;
    let validPathsData = null;
    let domainsData = null;

    try {
      testsData = cachedTests ? JSON.parse(cachedTests) : null;
      validPathsData = validPaths ? JSON.parse(validPaths) : null;
      domainsData = domains ? JSON.parse(domains) : null;
    } catch (parseError) {
      console.error('Error parsing cached data:', parseError);
    }

    // Count active tests
    let activeTestsCount = 0;
    let totalTestsCount = 0;
    let testPaths: string[] = [];

    if (testsData) {
      if (Array.isArray(testsData)) {
        totalTestsCount = testsData.length;
        activeTestsCount = testsData.filter(test =>
          test.status === 'active' || test.status === 'in progress'
        ).length;
        testPaths = testsData.map(test => test.page_path);
      } else if (testsData.tests) {
        const tests = Object.values(testsData.tests);
        totalTestsCount = tests.length;
        activeTestsCount = tests.filter((test: any) =>
          test.status === 'active' || test.status === 'in progress'
        ).length;
        testPaths = tests.map((test: any) => test.page_path);
      }
    }

    return {
      website_id: websiteId,
      domain_blocked: domainStatus.blocked,
      domain_block_reason: domainStatus.reason,
      active_tests_count: activeTestsCount,
      total_tests_count: totalTestsCount,
      test_paths: testPaths,
      valid_paths_count: validPathsData ? Object.keys(validPathsData).length : 0,
      domains_count: domainsData ? domainsData.length : 0,
      cache_status: {
        has_tests_cache: !!cachedTests,
        has_valid_paths_cache: !!validPaths,
        has_domains_cache: !!domains
      },
      checked_at: new Date().toISOString()
    };

  } catch (error) {
    console.error('Error getting detailed blocking stats:', error);
    return {
      website_id: websiteId,
      error: 'Failed to get detailed stats',
      checked_at: new Date().toISOString()
    };
  }
}

/**
 * CORS utility function
 */
function corsResponse(body: string, status: number, requestOrigin?: string): Response {
  // Define allowed origins
  const allowedOrigins = [
    'http://localhost:3000',
    'https://app.splithub.io',
    'http://127.0.0.1:3000'
  ];

  // Determine the CORS origin to use
  let corsOrigin = allowedOrigins[0]; // Default

  if (requestOrigin) {
    // Check if origin is in allowed list or is localhost
    if (allowedOrigins.includes(requestOrigin) || requestOrigin.startsWith('http://localhost:') || requestOrigin.startsWith('http://127.0.0.1:')) {
      corsOrigin = requestOrigin;
    }
  }

  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin'
    }
  });
}
