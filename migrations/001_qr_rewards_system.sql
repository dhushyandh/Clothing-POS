-- ALAN POS: QR-Based Rewards & Social Media Campaign Management System
-- Idempotent PostgreSQL Migration (Safe to run multiple times)

BEGIN;

-- 1. Extend staff with server-verified password/PIN hashes (for real backend RBAC)
ALTER TABLE staff ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE staff ADD COLUMN IF NOT EXISTS pin_hash VARCHAR(255);

-- 2. Extend sales with reward tracking columns (never stores claim links or tokens)
ALTER TABLE sales ADD COLUMN IF NOT EXISTS reward_discount NUMERIC(12,2) DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS reward_code VARCHAR(64);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS campaign_id VARCHAR(64);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_idempotency ON sales(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- 3. Reward Campaigns Table
CREATE TABLE IF NOT EXISTS reward_campaigns (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(32) UNIQUE NOT NULL,
  name VARCHAR(180) NOT NULL,
  description TEXT,
  campaign_type VARCHAR(48) NOT NULL DEFAULT 'instagram_giveaway'
    CHECK (campaign_type IN (
      'instagram_giveaway',
      'influencer_promo',
      'festival_offer',
      'customer_reward',
      'anniversary',
      'exclusive_coupon'
    )),
  banner_url TEXT,
  instagram_reel_url TEXT,
  influencer_name VARCHAR(128),
  -- Financial fields stored in exact integer minor units / basis points:
  -- percentage: basis points (e.g. 1000 = 10.00%, max 10000 = 100%)
  -- fixed: paise (e.g. 50000 = INR 500.00)
  discount_type VARCHAR(16) NOT NULL DEFAULT 'percentage'
    CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  max_discount_paise INTEGER CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  min_purchase_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_purchase_paise >= 0),
  max_rewards INTEGER NOT NULL DEFAULT 100 CHECK (max_rewards > 0),
  issued_count INTEGER NOT NULL DEFAULT 0 CHECK (issued_count >= 0),
  redemption_limit_per_reward INTEGER NOT NULL DEFAULT 1 CHECK (redemption_limit_per_reward >= 1),
  transferable BOOLEAN NOT NULL DEFAULT FALSE,
  allow_stacking BOOLEAN NOT NULL DEFAULT FALSE,
  redemption_channel VARCHAR(32) NOT NULL DEFAULT 'in_store' CHECK (redemption_channel IN ('in_store')),
  eligible_category_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  eligible_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_reward_validity_days INTEGER NOT NULL DEFAULT 7 CHECK (default_reward_validity_days >= 1),
  terms_and_conditions TEXT,
  public_campaign_slug VARCHAR(128) UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (ends_at >= starts_at),
  CHECK (discount_type <> 'percentage' OR discount_value <= 10000)
);

CREATE INDEX IF NOT EXISTS idx_reward_campaigns_status ON reward_campaigns(status, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS idx_reward_campaigns_influencer ON reward_campaigns(influencer_name);

-- 4. Individual Reward Coupons Table (Private customer reward instances)
CREATE TABLE IF NOT EXISTS reward_coupons (
  id VARCHAR(64) PRIMARY KEY,
  reward_code VARCHAR(32) UNIQUE NOT NULL,
  campaign_id VARCHAR(64) NOT NULL REFERENCES reward_campaigns(id) ON DELETE RESTRICT,
  claim_token_hash VARCHAR(128) UNIQUE NOT NULL,
  customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  holder_name VARCHAR(128) NOT NULL,
  holder_phone_normalized VARCHAR(32),
  holder_phone_masked VARCHAR(32),
  instagram_username VARCHAR(128),
  discount_type VARCHAR(16) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  max_discount_paise INTEGER CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  min_purchase_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_purchase_paise >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'issued'
    CHECK (status IN ('issued', 'claimed', 'available', 'reserved', 'redeemed', 'expired', 'revoked')),
  issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  claim_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  redeem_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  claimed_at TIMESTAMP WITH TIME ZONE,
  reserved_at TIMESTAMP WITH TIME ZONE,
  redeemed_at TIMESTAMP WITH TIME ZONE,
  revoked_at TIMESTAMP WITH TIME ZONE,
  revoke_reason TEXT,
  issued_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  revoked_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  reissue_count INTEGER NOT NULL DEFAULT 0 CHECK (reissue_count >= 0),
  suspicious_attempts INTEGER NOT NULL DEFAULT 0 CHECK (suspicious_attempts >= 0),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_coupons_campaign_status ON reward_coupons(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_reward_coupons_phone ON reward_coupons(holder_phone_normalized);
CREATE INDEX IF NOT EXISTS idx_reward_coupons_ig ON reward_coupons(instagram_username);
CREATE INDEX IF NOT EXISTS idx_reward_coupons_expiry ON reward_coupons(status, redeem_expires_at);

-- 5. Reward Claims Table (Claim activation history from private customer web link)
CREATE TABLE IF NOT EXISTS reward_claims (
  id VARCHAR(64) PRIMARY KEY,
  reward_id VARCHAR(64) NOT NULL REFERENCES reward_coupons(id) ON DELETE CASCADE,
  campaign_id VARCHAR(64) NOT NULL REFERENCES reward_campaigns(id) ON DELETE CASCADE,
  claim_ip_hash VARCHAR(128),
  user_agent_summary VARCHAR(255),
  dm_verification_note TEXT,
  claimed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_claims_reward ON reward_claims(reward_id);

-- 6. Reward Reservations Table (Temporary checkout hold preventing concurrent double-scan)
CREATE TABLE IF NOT EXISTS reward_reservations (
  id VARCHAR(64) PRIMARY KEY,
  reward_id VARCHAR(64) NOT NULL REFERENCES reward_coupons(id) ON DELETE CASCADE,
  session_id VARCHAR(128) NOT NULL,
  terminal_id VARCHAR(64) NOT NULL DEFAULT 'Counter-01',
  cashier_id VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  cashier_name VARCHAR(128) NOT NULL,
  customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'released', 'committed', 'expired')),
  reserved_discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (reserved_discount_paise >= 0),
  cart_subtotal_paise INTEGER NOT NULL DEFAULT 0 CHECK (cart_subtotal_paise >= 0),
  reserved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  released_at TIMESTAMP WITH TIME ZONE,
  committed_at TIMESTAMP WITH TIME ZONE,
  release_reason TEXT
);

-- Enforce at database level that a reward can have at most ONE active reservation at a time
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_reward_reservation
  ON reward_reservations(reward_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_reward_reservations_expires ON reward_reservations(status, expires_at);

-- 7. Reward Redemptions Table (Immutable single-use redemption ledger)
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id VARCHAR(64) PRIMARY KEY,
  reward_id VARCHAR(64) UNIQUE NOT NULL REFERENCES reward_coupons(id) ON DELETE RESTRICT,
  campaign_id VARCHAR(64) NOT NULL REFERENCES reward_campaigns(id) ON DELETE RESTRICT,
  reservation_id VARCHAR(64) REFERENCES reward_reservations(id) ON DELETE SET NULL,
  sale_id VARCHAR(64) REFERENCES sales(id) ON DELETE SET NULL,
  invoice_no VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  customer_name VARCHAR(128) NOT NULL,
  customer_phone_masked VARCHAR(32),
  cashier_id VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  cashier_name VARCHAR(128) NOT NULL,
  bill_subtotal_paise INTEGER NOT NULL CHECK (bill_subtotal_paise >= 0),
  discount_applied_paise INTEGER NOT NULL CHECK (discount_applied_paise >= 0),
  bill_final_total_paise INTEGER NOT NULL CHECK (bill_final_total_paise >= 0),
  dm_verified_by_cashier BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key VARCHAR(128) UNIQUE NOT NULL,
  redeemed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_redemptions_campaign ON reward_redemptions(campaign_id, redeemed_at DESC);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_invoice ON reward_redemptions(invoice_no);

-- 8. Reward Audit Logs Table (Immutable security & fraud monitoring log)
CREATE TABLE IF NOT EXISTS reward_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  event_type VARCHAR(64) NOT NULL,
  severity VARCHAR(16) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  reward_id VARCHAR(64) REFERENCES reward_coupons(id) ON DELETE SET NULL,
  campaign_id VARCHAR(64) REFERENCES reward_campaigns(id) ON DELETE SET NULL,
  actor_type VARCHAR(24) NOT NULL DEFAULT 'system' CHECK (actor_type IN ('admin', 'cashier', 'customer', 'system')),
  actor_id VARCHAR(64),
  actor_name VARCHAR(128),
  ip_hash VARCHAR(128),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_audit_created ON reward_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reward_audit_severity ON reward_audit_logs(severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reward_audit_reward ON reward_audit_logs(reward_id);

-- 9. Serverless Rate Limiting Buckets Table
CREATE TABLE IF NOT EXISTS reward_rate_limits (
  bucket_key VARCHAR(160) PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 1,
  window_expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

COMMIT;
