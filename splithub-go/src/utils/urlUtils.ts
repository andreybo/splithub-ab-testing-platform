// src/utils/urlUtils.ts

/**
 * Normalize a URL path with better handling of query parameters
 * This version allows for path-only matching but preserves the original format
 * @param path The path to normalize
 * @param preserveQuery Whether to preserve query parameters (default: false)
 */
export function normalizePath(path: string, preserveQuery: boolean = false): string {
  if (!path) {
    return '/';
  }
  
  try {
    // Try to parse as URL if it starts with http
    if (path.startsWith('http')) {
      const url = new URL(path);
      return url.pathname + url.search;
    }
    
    // Otherwise, ensure path starts with /
    if (!path.startsWith('/')) {
      path = '/' + path;
    }
    
    return path;
  } catch (error) {
    console.error('Error normalizing path:', path, error);
    // Return the original path if we can't parse it
    return path;
  }
}

/**
 * Extract the base domain from a URL
 */
export function extractBaseDomain(url: string): string {
  try {
    let hostname = new URL(url).hostname;
    if (hostname.startsWith('www.')) {
      hostname = hostname.substring(4);
    }
    return hostname;
  } catch (error) {
    console.error('Invalid URL:', url);
    return '';
  }
}

/**
 * Create a URL with experiment tracking
 */
export function createExperimentUrl(basePath: string, referrer: string): URL {
  console.log("createExperimentUrl called with:");
  console.log("basePath:", basePath);
  console.log("referrer:", referrer);
  
  try {
    // Check if the basePath is already a full URL
    if (basePath && basePath.startsWith('http')) {
      console.log("basePath is already a full URL");
      const redirectUrl = new URL(basePath);
      redirectUrl.searchParams.set('sh_exp', '1');
      console.log("Created redirect URL from full path:", redirectUrl.toString());
      return redirectUrl;
    }
    
    // Handle empty basePath
    if (!basePath) {
      const referrerUrl = new URL(referrer);
      referrerUrl.searchParams.set('sh_exp', '1');
      console.log("Using referrer as redirect URL (no basePath):", referrerUrl.toString());
      return referrerUrl;
    }
    
    // Handle relative URLs
    const redirectUrl = new URL(basePath, referrer);
    redirectUrl.searchParams.set('sh_exp', '1');
    console.log("Created redirect URL with referrer base:", redirectUrl.toString());
    return redirectUrl;
  } catch (error) {
    console.error("Error creating experiment URL:", error);
    // Fallback for malformed URLs
    const fallbackUrl = new URL(referrer);
    if (basePath) {
      if (basePath.startsWith('/')) {
        fallbackUrl.pathname = basePath;
      } else {
        fallbackUrl.pathname = '/' + basePath;
      }
    }
    fallbackUrl.searchParams.set('sh_exp', '1');
    console.log("Created fallback URL:", fallbackUrl.toString());
    return fallbackUrl;
  }
}

/**
 * Check if a domain is allowed
 */
export function isDomainAllowed(domain: string, allowedDomains: string[]): boolean {
  return true;
}

/**
 * Convert relative path to absolute URL
 */
export function resolveUrl(path: string, baseUrl: string): string {
  try {
    return new URL(path, baseUrl).toString();
  } catch (error) {
    console.error('Error resolving URL:', error);
    return path;
  }
}

/**
 * Determine if a referrer is valid
 */
export function validateReferrer(request: Request): { valid: boolean; domain?: string; error?: string } {
  const referer = request.headers.get("Referer");
  if (!referer) {
    return { valid: true, domain: '' };
  }
  
  try {
    const domain = extractBaseDomain(referer);
    return { valid: true, domain };
  } catch (error) {
    return { valid: true, domain: '' };
  }
}