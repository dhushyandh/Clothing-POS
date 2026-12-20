-- ALAN POS: Influencer Promo QR Tracking & Per-Phone Promo Protection

BEGIN;

CREATE TABLE IF NOT EXISTS reward_influencers (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  instagram_handle VARCHAR(128),
  promo_slug VARCHAR(96) UNIQUE NOT NULL,
  default_campaign_id VARCHAR(64) NOT NULL REFERENCES reward_campaigns(id) ON DELETE CASCADE,
  discount_percent INTEGER NOT NULL DEFAULT 10 CHECK (discount_percent >= 1 AND discount_percent <= 100),
  max_rewards INTEGER NOT NULL DEFAULT 50 CHECK (max_rewards >= 1),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  notes TEXT,
  created_by VARCHAR(64) REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_influencers_slug ON reward_influencers(promo_slug);

COMMIT;
