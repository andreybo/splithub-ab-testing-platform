// src/services/analytics/index.ts

/**
 * Analytics Engine Service Module
 * 
 * This module provides a complete solution for interacting with Cloudflare Analytics Engine
 * for A/B testing analytics. It's split into logical components for better maintainability.
 */

// Main service class
export { AnalyticsEngineService } from './analyticsEngineService';

// Event logging
export { AnalyticsEventLogger } from './eventLogger';

// Data processing utilities
export * from './dataUtils';
export * from './dataProcessor';

// Query building utilities
export * from './queryBuilder';

// Type definitions
export * from './types';

// Re-export for backward compatibility
export { AnalyticsEngineService as default } from './analyticsEngineService';
