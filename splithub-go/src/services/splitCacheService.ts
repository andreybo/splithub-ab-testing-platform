import { Env } from '../types';

export class SplitCacheService {
  private kv: KVNamespace;

  constructor(env: Env) {
    this.kv = env.exredis;
  }

  /**
   * Invalidate all cache entries for a specific website
   */
  async invalidateWebsiteCache(websiteId: string): Promise<void> {
    try {
      // Get all cache keys for this website
      const listResult = await this.kv.list({ prefix: `split_cache:${websiteId}:` });

      if (listResult.keys.length === 0) {
        console.log(`No cache entries found for website ${websiteId}`);
        return;
      }

      // Delete all cache entries
      const deletePromises = listResult.keys.map(key => this.kv.delete(key.name));
      await Promise.all(deletePromises);

      console.log(`Invalidated ${listResult.keys.length} cache entries for website ${websiteId}`);
    } catch (error) {
      console.error(`Error invalidating cache for website ${websiteId}:`, error);
    }
  }

  /**
   * Invalidate cache for a specific domain under a website
   */
  async invalidateDomainCache(websiteId: string, domain: string): Promise<void> {
    try {
      const cacheKey = `split_cache:${websiteId}:${domain}`;
      await this.kv.delete(cacheKey);
      console.log(`Invalidated cache for ${cacheKey}`);
    } catch (error) {
      console.error(`Error invalidating cache for ${websiteId}:${domain}:`, error);
    }
  }

  /**
   * Get cache statistics for a website
   */
  async getCacheStats(websiteId: string): Promise<{ count: number; keys: string[] }> {
    try {
      const listResult = await this.kv.list({ prefix: `split_cache:${websiteId}:` });
      return {
        count: listResult.keys.length,
        keys: listResult.keys.map(k => k.name)
      };
    } catch (error) {
      console.error(`Error getting cache stats for website ${websiteId}:`, error);
      return { count: 0, keys: [] };
    }
  }

  /**
   * Clean up expired cache entries (for periodic cleanup)
   */
  async cleanupExpiredEntries(): Promise<void> {
    try {
      const listResult = await this.kv.list({ prefix: 'split_cache:' });
      const now = Date.now();
      let expiredCount = 0;

      for (const key of listResult.keys) {
        try {
          const value = await this.kv.get(key.name);
          if (value) {
            const parsedValue = JSON.parse(value);
            // Check if entry is older than 6 minutes (cache TTL is 5 minutes)
            if (parsedValue.timestamp && (now - parsedValue.timestamp) > 360000) {
              await this.kv.delete(key.name);
              expiredCount++;
            }
          }
        } catch (error) {
          // If we can't parse the value, it's probably corrupted, so delete it
          await this.kv.delete(key.name);
          expiredCount++;
        }
      }

      console.log(`Cleaned up ${expiredCount} expired cache entries`);
    } catch (error) {
      console.error('Error cleaning up expired cache entries:', error);
    }
  }

  /**
   * Get all cache keys with their values (for debugging)
   */
  async getAllCacheEntries(): Promise<{ [key: string]: any }> {
    try {
      const listResult = await this.kv.list({ prefix: 'split_cache:' });
      const entries: { [key: string]: any } = {};

      for (const key of listResult.keys) {
        try {
          const value = await this.kv.get(key.name);
          if (value) {
            entries[key.name] = JSON.parse(value);
          }
        } catch (error) {
          entries[key.name] = { error: 'Failed to parse value' };
        }
      }

      return entries;
    } catch (error) {
      console.error('Error getting all cache entries:', error);
      return {};
    }
  }
}