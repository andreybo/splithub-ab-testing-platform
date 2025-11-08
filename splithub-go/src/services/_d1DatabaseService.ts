// src/services/_d1DatabaseService.ts
import { Env } from '../types';

/**
 * Base class for D1 database operations (internal use)
 */
export class _D1DatabaseService {
  protected db: D1Database;

  constructor(env: Env) {
    if (!env.DB) {
      throw new Error('D1 database binding not found in environment');
    }
    this.db = env.DB;
  }

  /**
   * Safely executes a read query with error handling
   */
  protected async executeQuery<T>(query: string, params: any[] = []): Promise<T[]> {
    try {
      const stmt = this.db.prepare(query).bind(...params);
      const { results } = await stmt.all<T>();
      return results || [];
    } catch (error: any) {
      console.error('D1 read query error:', error);
      throw new Error(`D1 read query failed: ${error.message}`);
    }
  }

  /**
   * Safely executes a read query and returns the first result
   */
  protected async executeQueryFirst<T>(query: string, params: any[] = []): Promise<T | null> {
    try {
      const stmt = this.db.prepare(query).bind(...params);
      const result = await stmt.first<T>();
      return result;
    } catch (error: any) {
      console.error('D1 read query (first) error:', error);
      throw new Error(`D1 read query (first) failed: ${error.message}`);
    }
  }

  /**
   * Safely executes a write operation (INSERT, UPDATE, DELETE)
   */
  protected async executeWrite(query: string, params: any[] = []): Promise<D1Result> {
    try {
      const stmt = this.db.prepare(query).bind(...params);
      const result = await stmt.run();
      return result;
    } catch (error: any) {
      console.error('D1 write query error:', error);
      throw new Error(`D1 write query failed: ${error.message}`);
    }
  }

  /**
   * Executes a batch of statements in a transaction
   */
  protected async executeBatch(statements: D1PreparedStatement[]): Promise<D1Result[]> {
    try {
      const results = await this.db.batch(statements);
      return results;
    } catch (error: any) {
      console.error('D1 batch query error:', error);
      throw new Error(`D1 batch query failed: ${error.message}`);
    }
  }
}

/**
 * Generate a UUID
 */
export function generateUUID(): string {
  return crypto.randomUUID();
}

/**
* Format a date for D1 (YYYY-MM-DD HH:MM:SS)
*/
export function formatDateForD1(date: Date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Safely parse a JSON field from the database
 */
export function parseJSONField<T>(field: string | null | undefined, defaultValue: T): T {
  if (!field) {
    return defaultValue;
  }
  try {
    return JSON.parse(field) as T;
  } catch (error) {
    console.error('Error parsing JSON field:', error);
    return defaultValue;
  }
}