// src/services/databaseService.ts
import { Env } from '../types';
import { _D1DatabaseService, generateUUID, formatDateForD1, parseJSONField } from './_d1DatabaseService';

export { generateUUID, formatDateForD1, parseJSONField };

/**
 * Public service for interacting with the D1 database.
 * Exposes public methods that call the protected methods of _D1DatabaseService.
 */
export class DatabaseService extends _D1DatabaseService {
    constructor(env: Env) {
        super(env);
    }

    public async query<T>(query: string, params: any[] = []): Promise<T[]> {
        return this.executeQuery(query, params);
    }

    public async queryFirst<T>(query: string, params: any[] = []): Promise<T | null> {
        return this.executeQueryFirst(query, params);
    }

    public async write(query: string, params: any[] = []): Promise<D1Result> {
        return this.executeWrite(query, params);
    }

    public async batch(statements: D1PreparedStatement[]): Promise<D1Result[]> {
        return this.executeBatch(statements);
    }

    public getD1Instance(): D1Database {
        return this.db;
    }
}