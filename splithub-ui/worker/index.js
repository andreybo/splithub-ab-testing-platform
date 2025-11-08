/**
 * Cloudflare Worker for Splithub UI
 * Serves static assets and handles SPA routing
 */
export default {
  async fetch(request, env, ctx) {
    // Get the static assets binding
    const asset = await env.ASSETS.fetch(request);

    // If asset found, return it
    if (asset) {
      return asset;
    }

    // For SPA routing, fallback to index.html for non-asset requests
    const url = new URL(request.url);

    // Don't fallback for API routes or file extensions
    if (url.pathname.startsWith('/api/') || url.pathname.includes('.')) {
      return new Response('Not Found', { status: 404 });
    }

    // Return index.html for SPA routes
    const indexRequest = new Request(new URL('/', request.url), request);
    return env.ASSETS.fetch(indexRequest);
  }
};
