// src/types.ts

export interface Env {
  // Cloudflare bindings
  DB: D1Database;
  AUTH_KV: KVNamespace;
  exredis: KVNamespace;
  ANALYTICS_ENGINE: any;
  LOGS_BUCKET: any;

  // Authentication
  JWT_SECRET: string;
  AUTH_COOKIE_NAME?: string;
  AUTH_COOKIE_DOMAIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  FRONTEND_URL?: string;

  // Stripe
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  STRIPE_PRODUCT_ID?: string;

  // Redis
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;

  // AI Services
  ACCOUNT_ID: string;
  GATEWAY_ID: string;
  OPENAI_API_KEY: string;
  CLOUDFLARE_API_TOKEN: string;
  AGGREGATION_API_KEY: string;

  // Development mode flag
  DEVELOPMENT_MODE?: string;
}

export interface StripeCheckoutSessionCompletedEvent {
  type: 'checkout.session.completed';
  data: {
    object: StripeCheckoutSession;
  };
}

export interface StripeCheckoutSession {
  id: string;
  object: string;
  amount_total: number; // In cents
  url: string; // Added for accessing session URL
  metadata: {
    project_id: string;
    [key: string]: string | number;
  };
  error?: {
    message: string;
  };
  // Add other fields as needed
}

export type StripeEvent = StripeCheckoutSessionCompletedEvent;

// New interfaces for AI Analyze

export interface TestData {
  test_id: string;
  variant_statistics: VariantStatistics[];
  // Add other fields as needed
}

export interface VariantStatistics {
  variant_id: string;
  full_url?: string;
  content?: string;
  // Add other fields as needed
}

// New interfaces for AI Gateway response

export interface AiChoice {
  message?: {
    content: string;
  };
}

export interface AiResponse {
  choices: AiChoice[];
}
