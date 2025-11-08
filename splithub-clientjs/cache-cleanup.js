/**
 * SplitHub Cache Cleanup Utility
 * Cleans up expired cache entries to prevent localStorage bloat
 */
(function() {
  'use strict';

  const CACHE_CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
  const CACHE_CLEANUP_KEY = 'splithub_last_cleanup';

  /**
   * Clean up expired cache entries
   */
  function cleanupExpiredCaches() {
    const now = Date.now();
    const keysToRemove = [];

    // Check all localStorage keys for SplitHub entries
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('splithub_')) continue;

      try {
        // Handle "no tests" cache entries
        if (key.includes('_no_tests_')) {
          const cacheData = JSON.parse(localStorage.getItem(key));
          const cacheAge = now - cacheData.timestamp;
          if (cacheAge > 1800000) { // 30 minutes
            keysToRemove.push(key);
          }
        }

        // Handle rate limit entries
        if (key.includes('_last_request_')) {
          const timestamp = parseInt(localStorage.getItem(key));
          const age = now - timestamp;
          if (age > 300000) { // 5 minutes
            keysToRemove.push(key);
          }
        }

        // Handle old impression data (older than 7 days)
        if (key.includes('impression_time') || key.includes('variant_id') || key.includes('test_id')) {
          const timestamp = parseInt(localStorage.getItem(key));
          if (timestamp && (now - timestamp) > 7 * 24 * 60 * 60 * 1000) {
            keysToRemove.push(key);
          }
        }

        // Handle old conversion flags (older than 24 hours)
        if (key.includes('conversion_sent_')) {
          // These don't have timestamps, so we'll keep them for session persistence
          // but clean up if localStorage is getting full
          if (localStorage.length > 100) {
            keysToRemove.push(key);
          }
        }

      } catch (e) {
        // If we can't parse the data, it's probably corrupted - remove it
        keysToRemove.push(key);
      }
    }

    // Remove expired entries
    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
        console.log(`[SplitHub] Cleaned up expired cache: ${key}`);
      } catch (e) {
        console.warn(`[SplitHub] Failed to remove cache key: ${key}`, e);
      }
    });

    if (keysToRemove.length > 0) {
      console.log(`[SplitHub] Cache cleanup completed: removed ${keysToRemove.length} expired entries`);
    }

    // Update last cleanup timestamp
    localStorage.setItem(CACHE_CLEANUP_KEY, now.toString());
  }

  /**
   * Check if cleanup is needed and run if necessary
   */
  function checkAndRunCleanup() {
    try {
      const lastCleanup = localStorage.getItem(CACHE_CLEANUP_KEY);
      const now = Date.now();

      if (!lastCleanup || (now - parseInt(lastCleanup)) > CACHE_CLEANUP_INTERVAL) {
        cleanupExpiredCaches();
      }
    } catch (e) {
      console.warn('[SplitHub] Cache cleanup check failed:', e);
    }
  }

  // Run cleanup check when script loads
  checkAndRunCleanup();

  // Export for manual cleanup if needed
  if (typeof window !== 'undefined') {
    window.splithub = window.splithub || {};
    window.splithub.cleanupCache = cleanupExpiredCaches;
  }

})();