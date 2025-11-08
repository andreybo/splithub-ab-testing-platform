// src/utils/userAgentUtils.ts

/**
 * Type definition for Cloudflare-specific request properties
 */
export interface CloudflareRequestData {
	colo?: string;
	country?: string;
	city?: string;
	continent?: string;
	latitude?: string;
	longitude?: string;
	postalCode?: string;
	region?: string;
	regionCode?: string;
	timezone?: string;
	[key: string]: unknown;
}

/**
 * Extended Request type with Cloudflare properties
 */
export interface CloudflareRequest extends Omit<Request, 'cf'> {
	cf?: CloudflareRequestData;
}

/**
 * Extracts device type from user agent string
 */
export function parseUserAgentDevice(userAgent: string): string {
	if (/Mobile|Android|iPhone/.test(userAgent)) {
		return 'Mobile';
	} else if (/Tablet/.test(userAgent)) {
		return 'Tablet';
	} else {
		return 'Desktop';
	}
}

/**
 * Extracts browser info from user agent string
 */
export function parseBrowser(userAgent: string): string {
	if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) return 'Chrome';
	if (userAgent.includes('Firefox')) return 'Firefox';
	if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari';
	if (userAgent.includes('Edg')) return 'Edge';
	if (userAgent.includes('Opera') || userAgent.includes('OPR')) return 'Opera';
	return 'Other';
}

/**
 * Extracts OS info from user agent string
 */
export function parseOS(userAgent: string): string {
	if (userAgent.includes('Windows')) return 'Windows';
	if (userAgent.includes('Mac OS') || userAgent.includes('Macintosh')) return 'Mac OS';
	if (userAgent.includes('Linux')) return 'Linux';
	if (userAgent.includes('Android')) return 'Android';
	if (userAgent.includes('iPhone') || userAgent.includes('iPad')) return 'iOS';
	return 'Other';
}

/**
 * Extracts language preference from Accept-Language header
 */
export function parseAcceptLanguage(acceptLanguage: string): string {
	return acceptLanguage.split(',')[0] || 'Unknown Language';
}

/**
 * Extract user data from request
 */
export function extractUserData(request: Request, utmParams?: Record<string, string>): Record<string, string | undefined> {
	const userAgent = request.headers.get('user-agent') || 'Unknown';
	const acceptLanguage = request.headers.get('Accept-Language') || 'Unknown Language';
	const cfRequest = request as CloudflareRequest;

	return {
		ip_address: request.headers.get('CF-Connecting-IP') || undefined,
		colo: cfRequest.cf?.colo,
		country: cfRequest.cf?.country || request.headers.get('CF-IPCountry') || undefined,
		city: cfRequest.cf?.city,
		continent: cfRequest.cf?.continent,
		latitude: cfRequest.cf?.latitude,
		longitude: cfRequest.cf?.longitude,
		postalcode: cfRequest.cf?.postalCode,
		region: cfRequest.cf?.region,
		regionCode: cfRequest.cf?.regionCode,
		timezone: cfRequest.cf?.timezone,
		user_agent: userAgent,
		device: parseUserAgentDevice(userAgent),
		cf_ray: request.headers.get('CF-Ray') || undefined,
		cf_visitor: request.headers.get('CF-Visitor') || undefined,
		browser: parseBrowser(userAgent),
		os: parseOS(userAgent),
		language: parseAcceptLanguage(acceptLanguage),
		accept_language: acceptLanguage,
		...utmParams,
	};
}
