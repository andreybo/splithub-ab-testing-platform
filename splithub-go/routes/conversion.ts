// src/routes/conversion.ts
import { Env } from '../src/types';
import { TestService } from '../src/services/testService';
import { AnalyticsEngineService } from '../src/services/analyticsEngineService';
import { parseUserAgentDevice, parseBrowser, parseOS, parseAcceptLanguage, CloudflareRequest } from '../src/utils/userAgentUtils';

export async function handleConversionRequest(request: Request, env: Env): Promise<Response> {
	const testService = new TestService(env);
	const analyticsEngineService = new AnalyticsEngineService(env);

	try {
		const body = (await request.json()) as {
			website_id: string;
			variant_id: string;
			test_id: string;
			max_scroll_depth?: string;
			time_on_page?: string;
			utm_source?: string;
			utm_medium?: string;
			utm_campaign?: string;
			utm_term?: string;
			utm_content?: string;
			impression_time?: string;
			time_since_impression?: number;
			// Enhanced engagement metrics
			click_count?: number;
			focus_events?: number;
			page_views?: number;
			mouse_movements?: number;
			key_strokes?: number;
			page_load_time?: number;
			viewport_width?: number;
			viewport_height?: number;
			engagement_score?: number;
			// Milestone tracking
			scroll_25_percent?: number;
			scroll_50_percent?: number;
			scroll_75_percent?: number;
			scroll_100_percent?: number;
			session_1_min?: number;
			session_5_min?: number;
			session_10_min?: number;
			session_20_min?: number;
			// Element interaction counts
			button_clicks?: number;
			link_clicks?: number;
			input_interactions?: number;
			form_interactions?: number;
		};

		const {
			website_id,
			variant_id,
			test_id,
			max_scroll_depth,
			time_on_page,
			utm_source,
			utm_medium,
			utm_campaign,
			utm_term,
			utm_content,
			impression_time,
			time_since_impression: clientTimeSinceImpression,
			// Enhanced engagement metrics
			click_count,
			focus_events,
			page_views,
			mouse_movements,
			key_strokes,
			page_load_time,
			viewport_width,
			viewport_height,
			engagement_score,
			// Milestone tracking
			scroll_25_percent,
			scroll_50_percent,
			scroll_75_percent,
			scroll_100_percent,
			session_1_min,
			session_5_min,
			session_10_min,
			session_20_min,
			// Element interaction counts
			button_clicks,
			link_clicks,
			input_interactions,
			form_interactions,
		} = body;

		if (!website_id || !variant_id) {
			return new Response(JSON.stringify({ detail: 'Missing required fields: website_id or variant_id' }), {
				status: 400,
				headers: { 'Content-Type': 'application/json' },
			});
		}

		// Check if website has any active tests using the cache
		const cachePayload = await testService.getCachedTestData(website_id);
		if (!cachePayload || !cachePayload.tests) {
			console.log(`No cached data for website_id: ${website_id}.`);
			return new Response(JSON.stringify({ detail: 'No active tests for this website' }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' },
			});
		}

		// Check if there are any active or in-progress tests
		const hasActiveTests = Object.values(cachePayload.tests).some((test) => test.status === 'active' || test.status === 'in progress');

		if (!hasActiveTests) {
			console.log('No active tests found for website_id:', website_id);
			return new Response(JSON.stringify({ detail: 'No active tests for this website' }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' },
			});
		}

		// Get user location data from request
		// Use the imported CloudflareRequestData type

		// Access cf data safely using our CloudflareRequest type
		const cfRequest = request as CloudflareRequest;
		const cfData = cfRequest.cf || {};
		const userAgent = request.headers.get('user-agent') || 'Unknown';
		const acceptLanguage = request.headers.get('Accept-Language') || 'Unknown Language';

		// Collect user data similarly to impression tracking
		const userData = {
			ip_address: request.headers.get('CF-Connecting-IP') || 'Unknown',
			device: parseUserAgentDevice(userAgent) || 'Unknown',
			os: parseOS(userAgent) || 'Unknown',
			language: parseAcceptLanguage(acceptLanguage) || 'Unknown',
			browser: parseBrowser(userAgent) || 'Unknown',
			city: cfData.city || 'Unknown',
			country: cfData.country || 'Unknown',
			region: cfData.region || 'Unknown',
			continent: cfData.continent || 'Unknown',
		};

		// Calculate time since impression if provided
		let timeSinceImpression = null;

		// First try to use the client-provided time_since_impression
		if (clientTimeSinceImpression) {
			console.log('Using client-provided time_since_impression:', clientTimeSinceImpression);
			timeSinceImpression = clientTimeSinceImpression;
		}
		// Otherwise calculate it from impression_time if available
		else if (impression_time) {
			const impressionDate = new Date(parseInt(impression_time, 10));
			const currentDate = new Date();
			timeSinceImpression = Math.floor((currentDate.getTime() - impressionDate.getTime()) / 1000); // in seconds
			console.log('Calculated time_since_impression:', timeSinceImpression);
		} else {
			console.log('No impression time data available to calculate time_since_impression');
		}

		// Parse numeric values, defaulting to 0 if not provided
		const conversionData = {
			max_scroll_depth: max_scroll_depth ? parseInt(max_scroll_depth, 10) : 0,
			time_on_page: time_on_page ? parseInt(time_on_page, 10) : 0,
			time_since_impression: timeSinceImpression,
			// Enhanced engagement metrics
			click_count: click_count || 0,
			focus_events: focus_events || 0,
			page_views: page_views || 0,
			mouse_movements: mouse_movements || 0,
			key_strokes: key_strokes || 0,
			page_load_time: page_load_time || 0,
			viewport_width: viewport_width || 0,
			viewport_height: viewport_height || 0,
			engagement_score: engagement_score || 0,
			// Milestone tracking
			scroll_25_percent: scroll_25_percent || 0,
			scroll_50_percent: scroll_50_percent || 0,
			scroll_75_percent: scroll_75_percent || 0,
			scroll_100_percent: scroll_100_percent || 0,
			session_1_min: session_1_min || 0,
			session_5_min: session_5_min || 0,
			session_10_min: session_10_min || 0,
			session_20_min: session_20_min || 0,
			// Element interaction counts
			button_clicks: button_clicks || 0,
			link_clicks: link_clicks || 0,
			input_interactions: input_interactions || 0,
			form_interactions: form_interactions || 0,
		};

		console.log('[Conversion] ===============================');
		console.log('[Conversion] 🎯 Logging conversion to Analytics Engine');
		console.log('[Conversion] Website ID:', website_id);
		console.log('[Conversion] Test ID:', test_id);
		console.log('[Conversion] Variant ID:', variant_id);
		console.log('[Conversion] Conversion data summary:', {
			engagement_score: conversionData.engagement_score,
			time_on_page: conversionData.time_on_page,
			max_scroll_depth: conversionData.max_scroll_depth,
			time_since_impression: conversionData.time_since_impression,
		});
		console.log('[Conversion] ===============================');

		try {
			await analyticsEngineService.logConversion({
				test_id: test_id || '',
				variant_id: variant_id,
				country: userData.country,
				utm_source: utm_source,
				utm_medium: utm_medium,
				utm_campaign: utm_campaign,
				utm_term: utm_term,
				utm_content: utm_content,
				device: userData.device,
				browser: userData.browser,
				os: userData.os,
				language: userData.language,
				city: userData.city,
				engagement_score: conversionData.engagement_score,
				time_on_page: conversionData.time_on_page,
				scroll_depth: conversionData.max_scroll_depth,
				time_to_convert: conversionData.time_since_impression !== null ? conversionData.time_since_impression : undefined,
			});
			console.log('[Conversion] ✅ Conversion successfully logged to Analytics Engine');
		} catch (error) {
			console.error('[Conversion] ❌ Analytics Engine logging failed:', error);
			console.error('[Conversion] This means the conversion will NOT be recorded for analytics!');
			// Continue processing - don't throw error
		}

		return new Response(JSON.stringify({ detail: 'Conversion recorded successfully.' }), {
			status: 200,
			headers: { 'Content-Type': 'application/json' },
		});
	} catch (error) {
		console.error(`Error processing conversion request: ${error}`);
		return new Response(JSON.stringify({ detail: 'Internal server error' }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' },
		});
	}
}
