-- Stuvvy Database Migration 001: Pause Days, Service-Day Extension & Audit Governance
-- Targets PostgreSQL / relational SQL mirror alongside existing Stuvvy JSON ledger

BEGIN;

-- 1. Subscriptions table updates (track pause_days, extended_end_date, and >5 pause review flag)
ALTER TABLE IF EXISTS subscriptions
  ADD COLUMN IF NOT EXISTS service_days INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS pause_days INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pause_limit INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS original_end_date DATE,
  ADD COLUMN IF NOT EXISTS extended_end_date DATE,
  ADD COLUMN IF NOT EXISTS needs_pause_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Keep valid constraint on pause_days (flag legacy >5 rows before tightening or enforce via app trigger)
-- Formula: extended_end_date = start_date + (service_days - 1) + pause_days
-- Example: 01 Nov 2026 + 29 days = 30 Nov 2026; + 3 pause_days = 03 Dec 2026

-- 2. Backfill / flag legacy subscribers whose historical pause_days exceed the 5-day monthly cycle limit
-- Do NOT silently mutate or delete historical paused dates (e.g., Priyanka S = 9, Chhaya Mary = 7).
UPDATE subscriptions
SET
  needs_pause_review = TRUE,
  extended_end_date = (start_date + ((service_days - 1) + pause_days) * INTERVAL '1 day')::DATE
WHERE pause_days > pause_limit;

UPDATE subscriptions
SET
  extended_end_date = (start_date + ((service_days - 1) + pause_days) * INTERVAL '1 day')::DATE
WHERE extended_end_date IS NULL AND start_date IS NOT NULL;

-- 3. Meal Pause Audit Log table (immutable record: who, when, reason, meals paused, end-date delta)
CREATE TABLE IF NOT EXISTS meal_pause_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  customer_mobile VARCHAR(15) NOT NULL,
  customer_name VARCHAR(160) NOT NULL,
  plan_name VARCHAR(80) NOT NULL,
  action_type VARCHAR(40) NOT NULL, -- 'customer_meal_pause' | 'admin_meal_pause' | 'meals_resumed'
  performed_by VARCHAR(20) NOT NULL, -- 'customer' | 'admin'
  performer_name VARCHAR(160) NOT NULL,
  paused_dates_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  paused_meals_by_date JSONB NOT NULL DEFAULT '{}'::JSONB,
  previous_end_date DATE,
  revised_end_date DATE,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pause_audit_mobile_created
  ON meal_pause_audit_logs (customer_mobile, created_at DESC);

-- 4. OTP & Session tables (backstop for /api/auth/otp, /api/auth/verify, and Demo Subscriber account)
CREATE TABLE IF NOT EXISTS otp_challenges (
  mobile VARCHAR(15) PRIMARY KEY,
  otp_hash VARCHAR(128) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  request_count_window INTEGER NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  session_id VARCHAR(96) PRIMARY KEY,
  role VARCHAR(32) NOT NULL, -- 'subscriber' | 'demo' | 'corporate_manager' | 'admin' | 'executive'
  mobile VARCHAR(15),
  email VARCHAR(160),
  display_name VARCHAR(160) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Corporate Accounts, Employee Groups & GST Invoices
CREATE TABLE IF NOT EXISTS corporate_groups (
  id VARCHAR(64) PRIMARY KEY,
  company_name VARCHAR(200) NOT NULL,
  gstin VARCHAR(32),
  contact_name VARCHAR(160) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  contact_email VARCHAR(160) NOT NULL,
  plan_tier VARCHAR(80) NOT NULL DEFAULT 'Corporate Monthly',
  employee_count INTEGER NOT NULL DEFAULT 1,
  price_per_employee_inr NUMERIC(10, 2) NOT NULL DEFAULT 2299.00,
  billing_cycle_start DATE,
  billing_cycle_end DATE,
  employees_json JSONB NOT NULL DEFAULT '[]'::JSONB,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS corporate_gst_invoices (
  invoice_number VARCHAR(64) PRIMARY KEY,
  corporate_group_id VARCHAR(64) NOT NULL REFERENCES corporate_groups(id) ON DELETE CASCADE,
  billing_month VARCHAR(20) NOT NULL,
  taxable_amount_inr NUMERIC(12, 2) NOT NULL,
  cgst_inr NUMERIC(12, 2) NOT NULL,
  sgst_inr NUMERIC(12, 2) NOT NULL,
  total_amount_inr NUMERIC(12, 2) NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
