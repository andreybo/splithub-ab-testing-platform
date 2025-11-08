// src/services/loggingService.ts
import { DatabaseService } from './databaseService';
import { Env } from '../types';

/**
 * Service for handling application logging
 */
export class LoggingService extends DatabaseService {
  constructor(env: Env) {
    super(env);
  }
  
  /**
   * Log a test result to the database
   */
  async logTestResult(
    testId: string,
    variantId: string | null,
    uniqueId: string,
    userData: Record<string, any>
  ): Promise<void> {
    const logEntry = {
      test_id: testId,
      variant_id: variantId,
      unique_id: uniqueId,
      ip_address: userData.ip_address || "Unknown",
      device: userData.device || "Unknown",
      os: userData.os || "Unknown",
      language: userData.language || "Unknown",
      utm_source: userData.utm_source || null,
      utm_medium: userData.utm_medium || null,
      utm_campaign: userData.utm_campaign || null,
      utm_term: userData.utm_term || null,
      utm_content: userData.utm_content || null,
      accept_language: userData.accept_language || "Unknown",
      user_agent: userData.user_agent || "Unknown",
      country: userData.country || "Unknown",
      browser: userData.browser || "Unknown",
    };
    
    try {
        await this.write(
            'INSERT INTO test_results (test_id, variant_id, unique_id, ip_address, device, os, language, utm_source, utm_medium, utm_campaign, utm_term, utm_content, accept_language, user_agent, country, browser) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [logEntry.test_id, logEntry.variant_id, logEntry.unique_id, logEntry.ip_address, logEntry.device, logEntry.os, logEntry.language, logEntry.utm_source, logEntry.utm_medium, logEntry.utm_campaign, logEntry.utm_term, logEntry.utm_content, logEntry.accept_language, logEntry.user_agent, logEntry.country, logEntry.browser]
        );
      console.log(`Successfully logged test result for test ${testId}`);
    } catch (error) {
      // Don't throw errors for logging - just report them
      console.error("Error logging test result:", error);
    }
  }
  
  /**
   * Log an event to the R2 bucket
   */
  async logEventToStorage(env: Env, event: Record<string, any>): Promise<void> {
    try {
      const timestamp = new Date().toISOString();
      const key = `${timestamp}-${crypto.randomUUID()}.json`;
      const body = JSON.stringify({
        timestamp,
        ...event
      });
      
      await env.LOGS_BUCKET.put(key, body);
      console.log(`Event logged to storage with key: ${key}`);
    } catch (error) {
      console.error("Error logging event to storage:", error);
    }
  }
  
  /**
   * Log a conversion event
   */
  async logConversion(
    testId: string,
    variantId: string,
    uniqueId: string,
    conversionValue: number = 0,
    conversionType: string = 'default'
  ): Promise<void> {
    const conversionEntry = {
      test_id: testId,
      variant_id: variantId,
      unique_id: uniqueId,
      conversion_value: conversionValue,
      conversion_type: conversionType
    };
    
    try {
        await this.write(
            'INSERT INTO conversions (test_id, variant_id, unique_id, conversion_value, conversion_type) VALUES (?, ?, ?, ?, ?)',
            [conversionEntry.test_id, conversionEntry.variant_id, conversionEntry.unique_id, conversionEntry.conversion_value, conversionEntry.conversion_type]
        );
      console.log(`Successfully logged conversion for test ${testId}, variant ${variantId}`);
    } catch (error) {
      console.error("Error logging conversion:", error);
    }
  }
  
  /**
   * Log a verification result
   */
  async logVerificationResult(
    testId: string,
    variantId: string,
    uniqueId: string,
    verificationData: Record<string, any>
  ): Promise<void> {
    const verificationEntry = {
      test_id: testId,
      variant_id: variantId,
      unique_id: uniqueId,
      test_url: verificationData.test_url || null,
      is_successful: verificationData.is_successful || true,
      verification_notes: verificationData.verification_notes || '',
      verified_at: verificationData.verified_at || new Date().toISOString()
    };
    
    try {
      // For now, we'll log to the same conversions table with a special type
      // In a production environment, you might want to create a dedicated verifications table
        await this.write(
            'INSERT INTO conversions (test_id, variant_id, unique_id, test_url, is_successful, verification_notes, verified_at, conversion_type, conversion_value) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [verificationEntry.test_id, verificationEntry.variant_id, verificationEntry.unique_id, verificationEntry.test_url, verificationEntry.is_successful, verificationEntry.verification_notes, verificationEntry.verified_at, 'verification', verificationData.is_successful ? 1 : 0]
        );
      
      console.log(`Successfully logged verification for test ${testId}, variant ${variantId}`);
    } catch (error) {
      console.error("Error logging verification:", error);
      throw error; // We'll let the caller handle this error
    }
  }
}
