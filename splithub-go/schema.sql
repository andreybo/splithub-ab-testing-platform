-- Cloudflare D1 Schema for SplitHub
-- SQLite syntax (D1 is based on SQLite)
-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  company TEXT,
  phone TEXT,
  subscription_id TEXT,
  subscription_status TEXT DEFAULT 'free',
  plan_name TEXT DEFAULT 'Free Plan',
  subscription_amount INTEGER,
  subscription_interval TEXT,
  next_billing_date TEXT,
  stripe_customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_deleted INTEGER NOT NULL DEFAULT 0
);
-- Projects table
CREATE TABLE IF NOT EXISTS projects (
  project_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  user_id TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  max_impressions INTEGER,
  spent_impressions INTEGER DEFAULT 0,
  reserved_impressions INTEGER DEFAULT 0,
  deleted_impressions INTEGER DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- Websites table
CREATE TABLE IF NOT EXISTS websites (
  website_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_deleted INTEGER NOT NULL DEFAULT 0,
  exclude_data TEXT,
  -- JSON array as TEXT
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);
-- Project access table
CREATE TABLE IF NOT EXISTS project_access (
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  email TEXT,
  access_level TEXT NOT NULL,
  PRIMARY KEY (user_id, project_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);
-- Tests table
CREATE TABLE IF NOT EXISTS tests (
  test_id TEXT PRIMARY KEY,
  website_id TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  name TEXT NOT NULL,
  page_path TEXT NOT NULL,
  status TEXT NOT NULL,
  test_type TEXT NOT NULL,
  traffic_percentage REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  variants_amount INTEGER NOT NULL,
  impression_limit INTEGER,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  full_url TEXT NOT NULL,
  spent_impressions INTEGER DEFAULT 0,
  description TEXT,
  old_test INTEGER DEFAULT 0,
  last_aggregated TEXT,
  FOREIGN KEY (website_id) REFERENCES websites(website_id) ON DELETE CASCADE
);
-- Test variants table
CREATE TABLE IF NOT EXISTS test_variants (
  variant_id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL,
  name TEXT NOT NULL,
  full_url TEXT NOT NULL,
  page_path TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (test_id) REFERENCES tests(test_id) ON DELETE CASCADE
);
-- Test targeting rules table
CREATE TABLE IF NOT EXISTS test_targeting_rules (
  rule_id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (
    rule_type IN (
      'url_targeting',
      'device_type',
      'visitor_type',
      'country',
      'browser_language',
      'traffic_source',
      'referrer',
      'url_parameter',
      'browser',
      'os',
      'region',
      'city',
      'segment',
      'event',
      'ip_exclusion'
    )
  ),
  rule_config TEXT NOT NULL DEFAULT '{}',
  -- JSON as TEXT
  is_include INTEGER NOT NULL DEFAULT 1,
  -- 1 = include, 0 = exclude
  priority INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Impressions table (analytics data)
CREATE TABLE IF NOT EXISTS impressions (
  impression_id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL,
  test_id TEXT NOT NULL,
  unique_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  ip_address TEXT,
  city TEXT,
  country TEXT,
  region TEXT,
  continent TEXT,
  device TEXT,
  os TEXT,
  browser TEXT,
  language TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_term TEXT,
  utm_content TEXT,
  FOREIGN KEY (variant_id) REFERENCES test_variants(variant_id) ON DELETE CASCADE,
  FOREIGN KEY (test_id) REFERENCES tests(test_id) ON DELETE CASCADE
);
-- Conversions table (analytics data)
CREATE TABLE IF NOT EXISTS conversions (
  conversion_id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL,
  test_id TEXT NOT NULL,
  unique_id TEXT,
  -- Optional for standalone conversions
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  time_since_impression INTEGER,
  ip_address TEXT,
  city TEXT,
  country TEXT,
  region TEXT,
  continent TEXT,
  device TEXT,
  os TEXT,
  browser TEXT,
  language TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_term TEXT,
  utm_content TEXT,
  FOREIGN KEY (variant_id) REFERENCES test_variants(variant_id) ON DELETE CASCADE,
  FOREIGN KEY (test_id) REFERENCES tests(test_id) ON DELETE CASCADE
);
-- Auth sessions table (for KV backup/reference)
CREATE TABLE IF NOT EXISTS auth_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- Billing history table
CREATE TABLE IF NOT EXISTS billing_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stripe_invoice_id TEXT,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT DEFAULT 'usd',
  status TEXT NOT NULL,
  invoice_url TEXT,
  date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- User preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY,
  email_notifications INTEGER DEFAULT 1,
  marketing_emails INTEGER DEFAULT 1,
  two_factor_enabled INTEGER DEFAULT 0,
  timezone TEXT DEFAULT 'UTC',
  date_format TEXT DEFAULT 'MM/DD/YYYY',
  theme TEXT DEFAULT 'light',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- User sessions table
CREATE TABLE IF NOT EXISTS user_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_info TEXT,
  ip_address TEXT,
  location TEXT,
  last_active TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  is_current INTEGER DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- Password reset tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_websites_project_id ON websites(project_id);
CREATE INDEX IF NOT EXISTS idx_project_access_user_id ON project_access(user_id);
CREATE INDEX IF NOT EXISTS idx_project_access_project_id ON project_access(project_id);
CREATE INDEX IF NOT EXISTS idx_tests_website_id ON tests(website_id);
CREATE INDEX IF NOT EXISTS idx_test_variants_test_id ON test_variants(test_id);
CREATE INDEX IF NOT EXISTS idx_test_targeting_rules_test_id ON test_targeting_rules(test_id);
CREATE INDEX IF NOT EXISTS idx_test_targeting_rules_rule_type ON test_targeting_rules(rule_type);
CREATE INDEX IF NOT EXISTS idx_impressions_variant_id ON impressions(variant_id);
CREATE INDEX IF NOT EXISTS idx_impressions_test_id ON impressions(test_id);
CREATE INDEX IF NOT EXISTS idx_impressions_unique_id ON impressions(unique_id);
CREATE INDEX IF NOT EXISTS idx_conversions_variant_id ON conversions(variant_id);
CREATE INDEX IF NOT EXISTS idx_conversions_test_id ON conversions(test_id);
CREATE INDEX IF NOT EXISTS idx_conversions_unique_id ON conversions(unique_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_billing_history_user_id ON billing_history(user_id);
CREATE INDEX IF NOT EXISTS idx_billing_history_date ON billing_history(date);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token_hash ON password_reset_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);
-- Aggregation tables for metrics storage
CREATE TABLE IF NOT EXISTS aggregated_test_data (
  test_id TEXT PRIMARY KEY,
  aggregated_at TEXT NOT NULL,
  global_impressions INTEGER DEFAULT 0,
  global_conversions INTEGER DEFAULT 0,
  global_avg_max_scroll_depth REAL DEFAULT 0,
  global_avg_time_on_page REAL DEFAULT 0,
  global_avg_time_since_impression REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS aggregated_variant_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  aggregated_at TEXT NOT NULL,
  impressions INTEGER DEFAULT 0,
  conversions INTEGER DEFAULT 0,
  ctr REAL DEFAULT 0,
  avg_max_scroll_depth REAL DEFAULT 0,
  avg_time_on_page REAL DEFAULT 0,
  avg_time_since_impression REAL DEFAULT 0,
  variant_name TEXT,
  UNIQUE(test_id, variant_id),
  FOREIGN KEY (test_id) REFERENCES tests(test_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS aggregated_timeline_data (
  test_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  day TEXT NOT NULL,
  impressions INTEGER DEFAULT 0,
  conversions INTEGER DEFAULT 0,
  ctr REAL DEFAULT 0,
  PRIMARY KEY (test_id, variant_id, day),
  FOREIGN KEY (test_id) REFERENCES tests(test_id) ON DELETE CASCADE
);
-- Indexes for aggregation tables
CREATE INDEX IF NOT EXISTS idx_aggregated_test_data_test_id ON aggregated_test_data(test_id);
CREATE INDEX IF NOT EXISTS idx_aggregated_variant_data_test_id ON aggregated_variant_data(test_id);
CREATE INDEX IF NOT EXISTS idx_aggregated_variant_data_variant_id ON aggregated_variant_data(variant_id);
CREATE INDEX IF NOT EXISTS idx_aggregated_timeline_data_test_id ON aggregated_timeline_data(test_id);
CREATE INDEX IF NOT EXISTS idx_aggregated_timeline_data_day ON aggregated_timeline_data(day);