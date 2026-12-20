-- ALAN POS: Influencer & Coupon Management System (Upgrade Migration 003)
-- Safely archives legacy QR reward workflow tables without deleting business data.

BEGIN;

-- 1. Safely mark legacy QR reward tables as archived (preserve all historical rows)
COMMENT ON TABLE reward_campaigns IS 'ARCHIVED legacy QR reward campaigns (read-only historical record)';
COMMENT ON TABLE reward_redemptions IS 'ARCHIVED legacy QR reward redemptions (read-only historical record)';

-- 2. Extend sales with coupon & manual discount authorization fields
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_id VARCHAR(64);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(48);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS influencer_id VARCHAR(64);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS coupon_discount NUMERIC(12,2) DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS manual_discount_percent NUMERIC(5,2) DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS discount_authorized_by VARCHAR(128);

-- 3. Influencers Table
CREATE TABLE IF NOT EXISTS influencers (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  instagram_username VARCHAR(128),
  phone VARCHAR(32),
  social_profile_url TEXT,
  notes TEXT,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_influencers_status ON influencers(status);
CREATE INDEX IF NOT EXISTS idx_influencers_name ON influencers(name);

-- 4. Coupons Table (Unified Public & Exclusive Coupons)
CREATE TABLE IF NOT EXISTS coupons (
  id VARCHAR(64) PRIMARY KEY,
  coupon_name VARCHAR(180) NOT NULL,
  coupon_code VARCHAR(48) UNIQUE NOT NULL,
  coupon_type VARCHAR(16) NOT NULL CHECK (coupon_type IN ('public', 'exclusive')),
  influencer_id VARCHAR(64) REFERENCES influencers(id) ON DELETE SET NULL,
  assigned_customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  assigned_customer_name VARCHAR(128),
  assigned_customer_phone VARCHAR(32),
  discount_percent INTEGER NOT NULL CHECK (discount_percent >= 1 AND discount_percent <= 100),
  min_purchase_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_purchase_paise >= 0),
  max_discount_paise INTEGER CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  max_redemptions INTEGER NOT NULL DEFAULT 1 CHECK (max_redemptions >= 1),
  redemption_count INTEGER NOT NULL DEFAULT 0 CHECK (redemption_count >= 0),
  one_per_customer BOOLEAN NOT NULL DEFAULT FALSE,
  allow_stacking BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes TEXT,
  created_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (expires_at >= starts_at),
  CHECK (coupon_type <> 'exclusive' OR max_redemptions = 1)
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(coupon_code);
CREATE INDEX IF NOT EXISTS idx_coupons_influencer ON coupons(influencer_id);
CREATE INDEX IF NOT EXISTS idx_coupons_assigned_cust ON coupons(assigned_customer_id, assigned_customer_phone);
CREATE INDEX IF NOT EXISTS idx_coupons_status ON coupons(status, starts_at, expires_at);

-- 5. Coupon Redemptions Ledger (Atomic invoice-linked redemption & reinstatement log)
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id VARCHAR(64) PRIMARY KEY,
  coupon_id VARCHAR(64) NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
  influencer_id VARCHAR(64) REFERENCES influencers(id) ON DELETE SET NULL,
  sale_id VARCHAR(64) REFERENCES sales(id) ON DELETE SET NULL,
  invoice_no VARCHAR(64) NOT NULL,
  customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  customer_name VARCHAR(128) NOT NULL,
  customer_phone_normalized VARCHAR(32),
  cashier_id VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  cashier_name VARCHAR(128) NOT NULL,
  bill_subtotal_paise INTEGER NOT NULL CHECK (bill_subtotal_paise >= 0),
  discount_applied_paise INTEGER NOT NULL CHECK (discount_applied_paise >= 0),
  bill_final_total_paise INTEGER NOT NULL CHECK (bill_final_total_paise >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'redeemed' CHECK (status IN ('redeemed', 'reinstated')),
  reinstated_at TIMESTAMP WITH TIME ZONE,
  reinstated_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  reinstate_reason TEXT,
  idempotency_key VARCHAR(128) UNIQUE NOT NULL,
  redeemed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id, status);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_influencer ON coupon_redemptions(influencer_id, redeemed_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_invoice ON coupon_redemptions(invoice_no);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_phone ON coupon_redemptions(coupon_id, customer_phone_normalized);

-- 6. Coupon & Influencer Audit Logs
CREATE TABLE IF NOT EXISTS coupon_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  event_type VARCHAR(64) NOT NULL,
  severity VARCHAR(16) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  coupon_id VARCHAR(64) REFERENCES coupons(id) ON DELETE SET NULL,
  influencer_id VARCHAR(64) REFERENCES influencers(id) ON DELETE SET NULL,
  actor_id VARCHAR(64),
  actor_name VARCHAR(128),
  ip_hash VARCHAR(128),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_coupon_audit_created ON coupon_audit_logs(created_at DESC);

COMMIT;
