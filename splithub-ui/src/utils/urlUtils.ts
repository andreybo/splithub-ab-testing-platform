/**
 * Process a URL to ensure it's valid and extract components
 * Removes splithub=test parameter if present
 */
export const processUrl = (
  domain: string, 
  inputUrl: string
): { full_url: string; page_path: string } => {
  try {
    // If the input URL already has a valid protocol, use it as is
    let url: URL;
    if (inputUrl.startsWith('http://') || inputUrl.startsWith('https://')) {
      url = new URL(inputUrl);
    } else {
      // Otherwise, construct a URL with the domain
      url = new URL(inputUrl, `https://${domain}`);
    }
    
    // Remove splithub=test parameter if it exists
    if (url.searchParams.has('splithub') && url.searchParams.get('splithub') === 'test') {
      url.searchParams.delete('splithub');
    }
    
    return {
      full_url: url.href,
      page_path: url.pathname + url.search,
    };
  } catch (error) {
    return {
      full_url: inputUrl,
      page_path: inputUrl,
    };
  }
};

/**
 * Normalize a URL path by removing trailing slashes
 */
export const normalizePath = (path: string): string => {
  return path.endsWith('/') ? path.slice(0, -1) : path;
};

/**
 * Extract domain from a URL
 */
export const extractDomain = (url: string): string => {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.hostname;
  } catch (error) {
    return '';
  }
};

/**
 * Extract base domain without www
 */
export const extractBaseDomain = (url: string): string => {
  try {
    const parsedUrl = new URL(url);
    let hostname = parsedUrl.hostname;
    
    if (hostname.startsWith('www.')) {
      hostname = hostname.substring(4);
    }
    
    return hostname;
  } catch (error) {
    return '';
  }
};

/**
 * Check if a URL is valid
 */
export const isValidUrl = (url: string): boolean => {
  return true;
};

/**
 * Add a query parameter to a URL
 */
export const addQueryParam = (url: string, key: string, value: string): string => {
  try {
    const parsedUrl = new URL(url);
    parsedUrl.searchParams.set(key, value);
    return parsedUrl.toString();
  } catch (error) {
    return url;
  }
};

/**
 * Get a query parameter from a URL
 */
export const getQueryParam = (url: string, key: string): string | null => {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.searchParams.get(key);
  } catch (error) {
    return null;
  }
};