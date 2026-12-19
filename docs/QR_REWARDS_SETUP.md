# ALAN POS — QR Rewards & Social Media Campaign System Guide

## 1. Architecture & Security Overview

The ALAN QR-Based Rewards system is implemented cleanly across both **ALAN Desktop (Electron Windows)** and **ALAN Web / Customer Pass (Vercel + Neon PostgreSQL)** without paid SMS OTP services:

- **Server-Side Persistence & Auth (`server/` + `api/[...route].ts`):**
  All PostgreSQL access and HMAC token signing run exclusively on the backend (`/api/*`). Client/renderer bundles (`VITE_*`) no longer carry database credentials or signing secrets.
- **Public Customer Pass (`/reward/<claimToken>`):**
  Accessible on any mobile phone without POS login. Displays masked mobile (`••••••3210`), pass state (`unclaimed`, `available`, `claimed`, `reserved`, `redeemed`, `expired`, `revoked`, `invalid_link`, `network_error`), and a dynamic `ALN1.<payload>.<signature>` QR code refreshing every 60 seconds.
- **Dynamic QR Honest Security Boundary:**
  The QR payload contains **only** an opaque signed identifier (`rid`, `jti`, `iat`, `exp`) — zero mobile numbers or discount amounts. While 60-second dynamic QR codes deter old screenshot reuse, deliberate sharing of live screens or links cannot be completely eliminated without paid OTP/KYC checks. Cashiers can check **Instagram DM verified** during checkout for high-value or suspicious redemptions.
- **Atomic POS Redemption (`POST /api/rewards/pos/redeem`):**
  Scanning a reward creates a 10-minute `reward_reservations` lock (`uq_active_reward_reservation`). Completion executes inside one PostgreSQL transaction (`BEGIN ... COMMIT`) to create the sale, deduct inventory, record `stock_movements`, update customer stats, and write an immutable `reward_redemptions` row. Bill returns never automatically reopen a redeemed pass; only Admin **Exceptional Reissue** logs a linked replacement with an audit record.

---

## 2. Database Migration (Neon PostgreSQL)

Ensure `DATABASE_URL` is configured in your environment (never as `VITE_DATABASE_URL`), then run:

```bash
npm run migrate:rewards
```

This applies `migrations/001_qr_rewards_system.sql` idempotently:
- Adds `password_hash` and `pin_hash` to `staff`.
- Adds `reward_discount`, `reward_code`, `campaign_id`, and `idempotency_key` to `sales`.
- Creates `reward_campaigns`, `reward_coupons`, `reward_claims`, `reward_reservations`, `reward_redemptions`, `reward_audit_logs`, and `reward_rate_limits`.

> **Staff Credentials Security Notice:** If initial staff rows had no `password_hash` / `pin_hash`, the migration seeds temporary dev credentials using `ALAN_DEFAULT_ADMIN_PASSWORD` / `ALAN_DEFAULT_ADMIN_PIN`. Rotate/update production passwords immediately via `POST /api/auth/staff-credential` or Admin settings before go-live, and **rotate any Neon `DATABASE_URL` or OAuth secrets that may have been exposed in earlier client bundles or commits**.

---

## 3. Environment Variables

Configure these in **Vercel Project Settings → Environment Variables** and local root `.env` (never commit `.env` files to Git):

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Server-only | Neon PostgreSQL pooled connection string |
| `REWARD_QR_SIGNING_SECRET` | Server-only | 32+ random bytes HMAC-SHA256 key for 60s dynamic QR tokens |
| `POS_AUTH_SECRET` | Server-only | 32+ random bytes HMAC-SHA256 key for staff RBAC session tokens |
| `PUBLIC_APP_URL` | Server-only | Public origin for claim links, e.g. `https://alan-clothing.vercel.app` |
| `VITE_API_BASE_URL` | Public / Client | Packaged Electron API origin (same public domain, zero secrets) |
| `VITE_GOOGLE_CLIENT_ID` | Public / Client | Google Web OAuth Client ID (optional for web sign-in) |

Generate fresh cryptographic secrets locally with Node:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 4. Campaign Setup & Operations

1. Sign in to ALAN POS as **Admin** and open **QR Rewards** in the left sidebar.
2. Click **Create Campaign**:
   - Choose type (`Instagram Giveaway`, `Influencer Promotion`, `Festival Offer`, etc.).
   - Defaults: `10% OFF`, `7 days` pass validity, `single-use`, `non-transferable`, `discount stacking disabled`, `in-store redemption only`.
   - Optionally restrict **Eligible Categories**, **Applicable Products**, **Minimum Purchase Amount**, and **Max Discount Cap**.
3. Click **Generate Rewards**:
   - Issue an individual winner pass (linked to an existing customer or new registration) or generate a batch.
   - Immediately copy the **Private Claim Link**, preformatted **Instagram DM Message**, or download the branded **ALAN Reward Card PNG**.
4. **In-Store Billing (`POS Billing → Scan Reward QR`)**:
   - Add customer & garments to bill, click **Scan Reward QR** (supports USB QR scanner, webcam via `jsQR`, or manual `ALN-RW-...` entry).
   - Completing payment atomically redeems the pass and prints campaign & reference details on 58mm / 80mm thermal receipts (never printing reusable claim links or tokens).

---

## 5. Deployment & Windows Electron `.exe` Rebuild

### Vercel Deployment
1. Set the environment variables above in Vercel.
2. Deploy `api/[...route].ts` + `apps/desktop/dist` via Vercel Git integration or:
   ```bash
   vercel --prod
   ```

### Windows Electron Desktop Build
```bash
# Install dependencies across workspace
npm install

# Run automated tests
npm test
node --experimental-strip-types --test tests/qr-rewards.test.ts

# Rebuild renderer + Electron main/preload + Windows installer (.exe)
npm run dist
```
Output installers are generated under `apps/desktop/release/`.
