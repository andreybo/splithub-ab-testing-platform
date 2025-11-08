// src/services/cacheService.ts
import { Env } from '../types';

/**
 * Service for working with Cloudflare KV storage
 */
export class CacheService {
  private kv: KVNamespace;
  private defaultTtl: number = 7200; // 2 hour default TTL

  constructor(env: Env) {
    this.kv = env.exredis;
  }

  /**
   * Get a value from the cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const cachedStr = await this.kv.get(key);
      if (!cachedStr) return null;
      return JSON.parse(cachedStr) as T;
    } catch (error) {
      console.error(`Error retrieving key ${key} from cache:`, error);
      return null;
    }
  }

  /**
   * Store a value in the cache
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<boolean> {
    try {
      const valueStr = JSON.stringify(value);
      await this.kv.put(key, valueStr, { expirationTtl: ttl || this.defaultTtl });
      return true;
    } catch (error) {
      console.error(`Error storing key ${key} in cache:`, error);
      return false;
    }
  }

  /**
   * Delete a key from the cache
   */
  async delete(key: string): Promise<boolean> {
    try {
      await this.kv.delete(key);
      return true;
    } catch (error) {
      console.error(`Error deleting key ${key} from cache:`, error);
      return false;
    }
  }

  /**
   * Creates a namespaced cache key
   */
  createKey(namespace: string, id: string, subKey?: string): string {
    return subKey
      ? `${namespace}:${id}:${subKey}`
      : `${namespace}:${id}`;
  }
}