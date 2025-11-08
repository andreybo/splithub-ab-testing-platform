// src/routes/shImpression.ts
import { Env } from '../src/types';
import { extractBaseDomain } from '../src/utils/urlUtils';
import { DatabaseService } from '../src/services/databaseService';
import { ImpressionBlockingService } from '../src/services/impressionBlockingService';
import { AnalyticsEngineService } from '../src/services/analyticsEngineService';

// Type definition for Cloudflare Worker Request with CF data
interface CFRequest extends Request {
  cf: {
    city?: string;
    country?: string;
    colo?: string;
    continent?: string;
    latitude?: string;
    longitude?: string;
    postalCode?: string;
    metroCode?: string;
    region?: string;
    regionCode?: string;
    timezone?: string;
    [key: string]: any;
  };
}

interface ShImpressionPayload {
  sh_id?: string;           // Optional: base64-encoded JSON with test data
  page_path?: string;       // Required if sh_id is not provided
  test_id?: string;         // For verification mode with sh_t_id parameter
  website_id?: string;      // For verification mode
  variant_id?: string;      // For verification mode
  utm_source?: string;      // UTM parameters from request
  utm_medium?: string;      // UTM parameters from request
  utm_campaign?: string;    // UTM parameters from request
  utm_term?: string;        // UTM parameters from request
  utm_content?: string;     // UTM parameters or verification mode tracking
  verification_mode?: boolean; // Flag for direct verification impressions
  // unique_id is no longer accepted from client - always generated on server
}

export async function handleShImpressionRequest(request: CFRequest, env: Env): Promise<Response> {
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
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin'
      }
    });
  }

  const dbService = new DatabaseService(env);
  const blockingService = new ImpressionBlockingService(env);
  const analyticsService = new AnalyticsEngineService(env);

  try {
    if (request.method !== 'POST') {
      return corsResponse(
        JSON.stringify({ detail: "Method Not Allowed" }),
        405,
        request.headers.get('Origin') ?? undefined
      );
    }

    const body = await request.json() as ShImpressionPayload;
    console.log("Impression request body:", body);

    // Determine operation modes from URL
    const url = new URL(request.url);
    const isTestMode = true; // Always bypass checks
    const testIdFromUrl = url.searchParams.get('sh_t_id');
    const verificationIdFromUrl = url.searchParams.get('utm_content');

    // Check verification mode
    const isVerificationMode = body.verification_mode === true ||
      (verificationIdFromUrl !== null && verificationIdFromUrl.startsWith('verify_'));

    // Get website_id for blocking check
    let websiteIdForBlocking = body.website_id;
    const pagePathForBlocking = body.page_path;

    // If sh_id is provided, extract website_id from it
    if (body.sh_id && !websiteIdForBlocking) {
      try {
        const decodedStr = atob(body.sh_id);
        const decodedData = JSON.parse(decodedStr);
        websiteIdForBlocking = decodedData.website_id;
      } catch (err) {
        console.error("Error decoding sh_id for blocking check:", err);
      }
    }

    // FAST BLOCKING CHECK - do this at the very beginning
    if (websiteIdForBlocking && pagePathForBlocking) {
      const blockingResult = await blockingService.shouldBlockImpression(
        websiteIdForBlocking,
        pagePathForBlocking,
        isTestMode,
        isVerificationMode
      );

      if (blockingResult.shouldBlock) {
        console.log(`[ImpressionBlocking] Blocked impression: ${blockingResult.reason}`);
        return corsResponse(
          JSON.stringify({
            detail: "Impression blocked",
            reason: blockingResult.reason
          }),
          403,
          request.headers.get('Origin') ?? undefined
        );
      }

      if (blockingResult.bypass) {
        console.log(`[ImpressionBlocking] Bypassing checks due to test/verification mode`);
      }
    }

    // Handle verification mode - direct impression for test verification
    if (body.verification_mode === true && body.test_id && body.website_id) {
      console.log(`Verification mode impression for test: ${body.test_id}`);

      // Collect user data from headers
      const userAgent = request.headers.get("user-agent") || "Unknown";
      const acceptLanguage = request.headers.get("Accept-Language") || "Unknown Language";
      // Get Cloudflare geolocation data from request
      const cfData = request.cf || {};

      const user_data = {
        ip_address: request.headers.get("CF-Connecting-IP") || "Unknown",
        device: parseUserAgentDevice(userAgent) || "Unknown",
        os: parseOS(userAgent) || "Unknown",
        language: parseAcceptLanguage(acceptLanguage) || "Unknown",
        utm_source: body.utm_source || null,
        utm_medium: body.utm_medium || null,
        utm_campaign: body.utm_campaign || null,
        utm_term: body.utm_term || null,
        utm_content: body.utm_content || null,
        accept_language: acceptLanguage || "Unknown",
        user_agent: userAgent || "Unknown",
        city: cfData.city || "Unknown",
        country: cfData.country || "Unknown",
        browser: parseBrowser(userAgent) || "Unknown",
        colo: cfData.colo || "Unknown",
        continent: cfData.continent || "Unknown",
        latitude: cfData.latitude ? parseFloat(cfData.latitude) : null,
        longitude: cfData.longitude ? parseFloat(cfData.longitude) : null,
        postalcode: cfData.postalCode || null,
        metrocode: cfData.metroCode || null,
        region: cfData.region || "Unknown",
        regioncode: cfData.regionCode || "Unknown",
        timezone: cfData.timezone || "Unknown",
        cf_ray: request.headers.get("CF-Ray") || null,
        cf_visitor: request.headers.get("CF-Visitor") || null,
      };

      // Return response immediately
      const response = corsResponse(
        JSON.stringify({
          message: "Verification impression logged successfully",
          timestamp: Date.now()
        }),
        200,
        request.headers.get('Origin') ?? undefined
      );

      // Log the impression directly, bypassing all checks (without waiting)
      analyticsService.logImpression({
        test_id: body.test_id,
        variant_id: body.variant_id || 'verification_variant',
        country: user_data.country,
        device: user_data.device,
        os: user_data.os,
        browser: user_data.browser,
        utm_source: user_data.utm_source ?? undefined,
        utm_medium: user_data.utm_medium ?? undefined,
        utm_campaign: user_data.utm_campaign ?? undefined,
        utm_term: user_data.utm_term ?? undefined,
        utm_content: user_data.utm_content ?? undefined,
        city: user_data.city,
        language: user_data.language,
        ip_address: user_data.ip_address
      }).catch(err => console.error("Async impression logging error:", err));

      return response;
    }

    // Collect user data from headers
    const userAgent = request.headers.get("user-agent") || "Unknown";
    const acceptLanguage = request.headers.get("Accept-Language") || "Unknown Language";
    // Get Cloudflare geolocation data from request
    const cfData = request.cf || {};

    const user_data = {
      ip_address: request.headers.get("CF-Connecting-IP") || "Unknown",
      device: parseUserAgentDevice(userAgent) || "Unknown",
      os: parseOS(userAgent) || "Unknown",
      language: parseAcceptLanguage(acceptLanguage) || "Unknown",
      utm_source: body.utm_source || null,
      utm_medium: body.utm_medium || null,
      utm_campaign: body.utm_campaign || null,
      utm_term: body.utm_term || null,
      utm_content: body.utm_content || null,
      accept_language: acceptLanguage || "Unknown",
      user_agent: userAgent || "Unknown",
      city: cfData.city || "Unknown",
      country: cfData.country || "Unknown",
      browser: parseBrowser(userAgent) || "Unknown",
      colo: cfData.colo || "Unknown",
      continent: cfData.continent || "Unknown",
      latitude: cfData.latitude ? parseFloat(cfData.latitude) : null,
      longitude: cfData.longitude ? parseFloat(cfData.longitude) : null,
      postalcode: cfData.postalCode || null,
      metrocode: cfData.metroCode || null,
      region: cfData.region || "Unknown",
      regioncode: cfData.regionCode || "Unknown",
      timezone: cfData.timezone || "Unknown",
      cf_ray: request.headers.get("CF-Ray") || null,
      cf_visitor: request.headers.get("CF-Visitor") || null,
    };

    // Check parameters in URL - variables already declared above
    console.log("Test mode enabled. Bypassing normal checks.");

    // Handle direct test ID and verification parameters in URL
    // Priority check for verification from URL - always handle this first
    if (verificationIdFromUrl && verificationIdFromUrl.startsWith('verify_')) {
      console.log(`Verification ID detected in URL: ${verificationIdFromUrl}`);

      // Set test ID from URL parameter if available
      if (testIdFromUrl) {
        console.log(`Test ID detected in URL for verification: ${testIdFromUrl}`);
        body.test_id = testIdFromUrl;
      }

      if (!body.utm_content) {
        body.utm_content = verificationIdFromUrl;
      }

      // Force verification mode for any request with verify_ utm_content
      console.log(`Converting request to verification mode based on URL parameters`);
      body.verification_mode = true;
      body.variant_id = body.variant_id || 'verification_variant';
      body.website_id = body.website_id || 'verification_website';

      // For validations without a test_id, use a placeholder
      if (!body.test_id) {
        body.test_id = `verification_test_${Date.now()}`;
        console.log(`Using placeholder test ID for verification: ${body.test_id}`);
      }
    }
    // Regular test mode handling (only if not already handled as verification)
    else if (isTestMode && testIdFromUrl && !body.verification_mode) {
      console.log(`Test ID detected in URL: ${testIdFromUrl}`);

      // Set test ID from URL
      if (!body.test_id) {
        body.test_id = testIdFromUrl;
      }
    }

    // Handle verification mode - direct impression for test verification
    // Note: we're relaxing the requirements to handle incomplete verification requests too
    if (body.verification_mode === true) {
      console.log(`Verification mode impression. Test ID: ${body.test_id || 'N/A'}, UTM Content: ${body.utm_content || 'N/A'}`);

      // Force required fields to have values for verification mode
      if (!body.test_id) {
        body.test_id = `verification_test_${Date.now()}`;
        console.log(`Using generated test ID: ${body.test_id} for verification`);
      }

      if (!body.website_id) {
        body.website_id = 'verification_website';
        console.log('Using default website_id for verification');
      }

      if (!body.variant_id) {
        body.variant_id = 'verification_variant';
        console.log('Using default variant_id for verification');
      }

      console.log(`Processing verification impression for test: ${body.test_id}`);

      // Return response immediately
      const response = corsResponse(
        JSON.stringify({
          message: "Verification impression logged successfully",
          timestamp: Date.now()
        }),
        200,
        request.headers.get('Origin') ?? undefined
      );

      // Log the impression directly - for verification we bypass ALL checks (without waiting)
      analyticsService.logImpression({
        test_id: body.test_id,
        variant_id: body.variant_id,
        country: user_data.country,
        device: user_data.device,
        os: user_data.os,
        browser: user_data.browser,
        utm_source: user_data.utm_source ?? undefined,
        utm_medium: user_data.utm_medium ?? undefined,
        utm_campaign: user_data.utm_campaign ?? undefined,
        utm_term: user_data.utm_term ?? undefined,
        utm_content: user_data.utm_content ?? undefined,
        city: user_data.city,
        language: user_data.language,
        ip_address: user_data.ip_address
      }).then(() => {
        console.log(`Verification impression successfully logged for test: ${body.test_id}`);
      }).catch(err => console.error("Async impression logging error:", err));

      return response;
    }

    // If sh_id is provided – process direct request using KV cache
    if (body.sh_id) {
      let decodedData;
      try {
        const decodedStr = atob(body.sh_id);
        decodedData = JSON.parse(decodedStr);
      } catch (err) {
        console.error("Error decoding sh_id:", err);
        return corsResponse(
          JSON.stringify({ detail: "Invalid sh_id parameter" }),
          400,
          request.headers.get('Origin') ?? undefined
        );
      }

      const { website_id, test_id, variant_id } = decodedData;
      if (!website_id || !test_id || !variant_id) {
        return corsResponse(
          JSON.stringify({ detail: "sh_id does not contain required fields" }),
          400,
          request.headers.get('Origin') ?? undefined
        );
      }

      // Check campaign activity using KV cache (exredis)
      const cachedStr = await env.exredis.get(`cached_data:${website_id}:tests`);
      if (!cachedStr) {
        console.error("No cached tests for website_id:", website_id);
        return corsResponse(
          JSON.stringify({ detail: "Campaign data not available" }),
          503,
          request.headers.get('Origin') ?? undefined
        );
      }
      const payload = JSON.parse(cachedStr);
      // payload.tests is a mapping keyed by normalized page_path
      const testsMapping = payload.tests;
      const activeTest = Object.values(testsMapping).find((test: any) => test.test_id === test_id);

      // Skip active check if we're in test mode
      if (!activeTest && !isTestMode) {
        console.error("Campaign is not active for sh_id:", decodedData);
        return corsResponse(
          JSON.stringify({ detail: "Campaign is not active" }),
          404,
          request.headers.get('Origin') ?? undefined
        );
      }

      if (isTestMode) {
        console.log("Test mode enabled with splithub=test. Bypassing active check for test_id:", test_id);
      }

      // Return response immediately
      const response = corsResponse(
        JSON.stringify({
          message: "Impression logged successfully",
          timestamp: Date.now()
        }),
        200,
        request.headers.get('Origin') ?? undefined
      );

      // Log impression data asynchronously (without waiting)
      analyticsService.logImpression({
        test_id: test_id,
        variant_id: variant_id,
        country: user_data.country,
        device: user_data.device,
        os: user_data.os,
        browser: user_data.browser,
        utm_source: user_data.utm_source ?? undefined,
        utm_medium: user_data.utm_medium ?? undefined,
        utm_campaign: user_data.utm_campaign ?? undefined,
        utm_term: user_data.utm_term ?? undefined,
        utm_content: user_data.utm_content ?? undefined,
        city: user_data.city,
        language: user_data.language,
        ip_address: user_data.ip_address
      }).catch(err => console.error("Async impression logging error:", err));

      return response;
    } else {
      // If sh_id is not provided, use preliminary logic by page_path
      if (!body.page_path) {
        return corsResponse(
          JSON.stringify({ detail: "Missing sh_id and page_path parameters" }),
          400,
          request.headers.get('Origin') ?? undefined
        );
      }

      // Process the page path to handle query parameters correctly
      let cleanPagePath = body.page_path;

      // Create a URL object to properly handle query parameters
      let pagePathUrl;
      try {
        // Try to create a URL object - add a base if needed
        const refererUrl = request.headers.get("Referer");
        const refererDomain = refererUrl ? extractBaseDomain(refererUrl) : 'splithub.io';

        pagePathUrl = cleanPagePath.startsWith('http')
          ? new URL(cleanPagePath)
          : new URL(`https://${refererDomain}${cleanPagePath.startsWith('/') ? '' : '/'}${cleanPagePath}`);

        if (isTestMode) {
          // Clone the search params
          const searchParams = new URLSearchParams(pagePathUrl.search);
          // Remove only the splithub parameter
          if (searchParams.has('splithub')) {
            searchParams.delete('splithub');
            // Reconstruct the path with all other parameters
            cleanPagePath = pagePathUrl.pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '');
          }
        }
      } catch (e) {
        // If URL parsing fails, use a simpler approach
        console.warn("URL parsing failed, using simple string handling:", e);

        if (isTestMode) {
          // Simple string replacement as fallback
          cleanPagePath = body.page_path.replace(/[?&]splithub=test(&|$)/g, (match, p1) => p1 === '&' ? '&' : '');
          // Clean up any trailing '?' or '&'
          cleanPagePath = cleanPagePath.replace(/[?&]$/g, '');
        }
      }

      console.log(`Original page_path: ${body.page_path}, Clean path: ${cleanPagePath}`);

      let testData;

      // Handle differently based on test mode
      if (isTestMode) {
        console.log("Test mode enabled. Querying for any tests (active or inactive) for clean path:", cleanPagePath);

        // In test mode, look for any test that matches the clean path
        testData = await dbService.query<any>(
          'SELECT t.*, tv.variant_id, tv.name as variant_name, tv.page_path as variant_page_path FROM tests t JOIN test_variants tv ON t.test_id = tv.test_id WHERE t.is_deleted = 0 AND t.page_path = ?',
          [cleanPagePath]
        );
      } else {
        // Regular mode - only look for active tests for the exact path
        testData = await dbService.query<any>(
          'SELECT * FROM active_tests WHERE page_path = ? LIMIT 1',
          [body.page_path]
        );
      }

      if (!testData || testData.length === 0) {
        console.error("No test found for page_path:", body.page_path);
        return corsResponse(
          JSON.stringify({ detail: "No test found for this page" }),
          404,
          request.headers.get('Origin') ?? undefined
        );
      }

      // Handle test data which could be an array in test mode
      const test = testData[0];

      // Select a variant if we're in test mode and have variants
      let variant_id = test.variant_id; // Default from active_tests

      if (isTestMode && testData.length > 0) {
        // Randomly select a variant
        const variant = testData[Math.floor(Math.random() * testData.length)];
        variant_id = variant.variant_id;
        console.log(`Test mode: randomly selected variant ${variant_id} from test ${test.test_id}`);
      }

      // Form a new sh_id from the test data
      const testPayload = {
        website_id: test.website_id,
        test_id: test.test_id,
        variant_id: variant_id,
      };
      const newShId = btoa(JSON.stringify(testPayload));

      // Return response immediately
      const response = corsResponse(
        JSON.stringify({
          message: "Impression logged successfully",
          timestamp: Date.now(),
          sh_id: newShId
        }),
        200,
        request.headers.get('Origin') ?? undefined
      );

      // Log impression data asynchronously (without waiting)
      analyticsService.logImpression({
        test_id: test.test_id,
        variant_id: variant_id,
        country: user_data.country,
        device: user_data.device,
        os: user_data.os,
        browser: user_data.browser,
        utm_source: user_data.utm_source ?? undefined,
        utm_medium: user_data.utm_medium ?? undefined,
        utm_campaign: user_data.utm_campaign ?? undefined,
        utm_term: user_data.utm_term ?? undefined,
        utm_content: user_data.utm_content ?? undefined,
        city: user_data.city,
        language: user_data.language,
        ip_address: user_data.ip_address
      }).catch(err => console.error("Async impression logging error:", err));

      return response;
    }
  } catch (error: any) {
    console.error("Error handling sh_impression request:", error);
    return corsResponse(
      JSON.stringify({
        detail: "Error processing impression",
        message: error.message || "Unknown error"
      }),
      500,
      request.headers.get('Origin') ?? undefined
    );
  }
}

// User agent parsing functions
function parseUserAgentDevice(userAgent: string): string {
  if (userAgent.match(/mobile|Android|iPhone|iPad|iPod/i)) {
    return "Mobile";
  }
  if (userAgent.match(/tablet|iPad/i)) {
    return "Tablet";
  }
  return "Desktop";
}

function parseOS(userAgent: string): string {
  if (userAgent.match(/Windows/i)) {
    return "Windows";
  }
  if (userAgent.match(/Macintosh|Mac OS X/i)) {
    return "macOS";
  }
  if (userAgent.match(/Linux/i)) {
    return "Linux";
  }
  if (userAgent.match(/Android/i)) {
    return "Android";
  }
  if (userAgent.match(/iPhone|iPad|iPod/i)) {
    return "iOS";
  }
  return "Unknown";
}

function parseBrowser(userAgent: string): string {
  if (userAgent.match(/Chrome/i) && !userAgent.match(/Edg|OPR/i)) {
    return "Chrome";
  }
  if (userAgent.match(/Firefox/i)) {
    return "Firefox";
  }
  if (userAgent.match(/Safari/i) && !userAgent.match(/Chrome|Edg|OPR/i)) {
    return "Safari";
  }
  if (userAgent.match(/Edg/i)) {
    return "Edge";
  }
  if (userAgent.match(/OPR/i)) {
    return "Opera";
  }
  return "Unknown";
}

function parseAcceptLanguage(acceptLanguage: string): string {
  if (!acceptLanguage) return "Unknown";
  const languages = acceptLanguage.split(",");
  if (languages.length === 0) return "Unknown";
  return languages[0].split(";")[0];
}

// Helper function for CORS responses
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
    status: status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
      'Access-Control-Allow-Credentials': 'true',
      'Vary': 'Origin'
    }
  });
}