import assert from 'node:assert/strict'
import { describe, it, after } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

// Load .env from repo root if DATABASE_URL is not already present
const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (m && !m[1].startsWith('VITE_') && process.env[m[1]] === undefined) {
      let val = m[2].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      process.env[m[1]] = val
    }
  }
}

import {
  generateId,
  generateRewardCode,
  generateSecureClaimToken,
  hashPassword,
  hashToken,
  maskPhone,
  signDynamicQrToken,
  signSessionToken,
  verifyDynamicQrToken,
  verifyPassword,
  verifySessionToken,
} from '../server/crypto.ts'
import { evaluateRewardEligibility } from '../server/rewardRules.ts'
import { generateReceiptHtml } from '../apps/desktop/src/utils/receiptGenerator.ts'
import { getSql } from '../server/db.ts'
import { routeApiRequest } from '../server/router.ts'
import { getPosAuthSecret } from '../server/config.ts'
import type { ApiRequest, ApiResponse } from '../server/http.ts'

function makeCampaign(overrides: Record<string, any> = {}) {
  const now = Date.now()
  return {
    id: 'cmp-test-1',
    name: 'ALAN Reel Drop 10%',
    status: 'active',
    discount_type: 'percentage' as const,
    discount_value: 1000, // 10.00%
    max_discount_paise: 50000, // Rs 500 cap
    min_purchase_paise: 100000, // Rs 1000 min purchase
    allow_stacking: false,
    eligible_category_ids: [] as string[],
    eligible_product_ids: [] as string[],
    starts_at: new Date(now - 3600_000).toISOString(),
    ends_at: new Date(now + 7 * 86400_000).toISOString(),
    ...overrides,
  }
}

function makeCoupon(overrides: Record<string, any> = {}) {
  const now = Date.now()
  return {
    id: 'rwd-test-1',
    reward_code: 'ALN-RW-TEST1234',
    campaign_id: 'cmp-test-1',
    customer_id: 'cust-100',
    holder_name: 'Arun Kumar',
    holder_phone_normalized: '9876543210',
    discount_type: 'percentage' as const,
    discount_value: 1000,
    max_discount_paise: 50000,
    min_purchase_paise: 100000,
    status: 'available',
    claim_expires_at: new Date(now + 7 * 86400_000).toISOString(),
    redeem_expires_at: new Date(now + 7 * 86400_000).toISOString(),
    claimed_at: new Date(now - 1000).toISOString(),
    ...overrides,
  }
}

describe('ALAN QR Rewards Cryptographic & Security Primitives', () => {
  it('mints opaque 60-second dynamic QR tokens containing no PII or discount values', () => {
    const secret = 'test-signing-secret-32-chars-minimum'
    const nowUnix = 1_800_000_000
    const { qrToken: token } = signDynamicQrToken('rwd-999', secret, nowUnix, 60)

    assert.ok(token.startsWith('ALN1.'))
    const bodyB64 = token.split('.')[1]
    const decodedJson = Buffer.from(bodyB64, 'base64url').toString('utf8')
    const parsed = JSON.parse(decodedJson)

    assert.equal(parsed.rid, 'rwd-999')
    assert.equal(parsed.exp - parsed.iat, 60)
    assert.equal(parsed.phone, undefined)
    assert.equal(parsed.discount, undefined)

    const validResult = verifyDynamicQrToken(token, secret, nowUnix + 30)
    assert.equal(validResult.valid, true)
    assert.equal(validResult.payload?.rid, 'rwd-999')
  })

  it('rejects expired and manipulated QR tokens', () => {
    const secret = 'test-signing-secret-32-chars-minimum'
    const nowUnix = 1_800_000_000
    const { qrToken: token } = signDynamicQrToken('rwd-999', secret, nowUnix, 60)

    const expiredRes = verifyDynamicQrToken(token, secret, nowUnix + 61)
    assert.equal(expiredRes.valid, false)
    assert.equal(expiredRes.reason, 'expired')

    const parts = token.split('.')
    const tamperedBody = Buffer.from(
      JSON.stringify({ v: 1, rid: 'rwd-HACKED', jti: 'x', iat: nowUnix, exp: nowUnix + 3600 })
    ).toString('base64url')
    const tamperedToken = `${parts[0]}.${tamperedBody}.${parts[2]}`

    const tamperRes = verifyDynamicQrToken(tamperedToken, secret, nowUnix + 10)
    assert.equal(tamperRes.valid, false)
    assert.equal(tamperRes.reason, 'invalid_signature')
    assert.equal(tamperRes.suspectedRewardId, 'rwd-HACKED')
  })

  it('hashes claim tokens & passwords and masks customer mobile numbers cleanly', () => {
    const raw = generateSecureClaimToken()
    assert.ok(raw.length >= 24)
    assert.notEqual(hashToken(raw), raw)
    assert.equal(maskPhone('+91 9876543210'), '••••••3210')

    const pwHash = hashPassword('alan2026')
    assert.equal(verifyPassword('alan2026', pwHash), true)
    assert.equal(verifyPassword('wrongpass', pwHash), false)

    const sTok = signSessionToken({ id: 'staff-1', role: 'Admin', name: 'Admin' }, 'auth-secret')
    assert.equal(verifySessionToken(sTok, 'auth-secret').valid, true)
    assert.equal(verifySessionToken(sTok, 'wrong-secret').valid, false)
  })
})

describe('ALAN Reward Rules & Anti-Fraud Eligibility Engine', () => {
  const sampleCart = [
    { productId: 'prod-1', categoryId: 'cat-2', unitPricePaise: 250000, qty: 1, itemDiscountPaise: 0, gstPercent: 5 },
  ]

  it('calculates exact capped percentage and fixed discounts in paise', () => {
    const pctResult = evaluateRewardEligibility({
      campaign: makeCampaign({ discount_type: 'percentage', discount_value: 1000, max_discount_paise: 50000 }),
      coupon: makeCoupon({ discount_type: 'percentage', discount_value: 1000, max_discount_paise: 50000 }),
      cartItems: [
        { productId: 'prod-1', categoryId: 'cat-2', unitPricePaise: 700000, qty: 1, itemDiscountPaise: 0, gstPercent: 5 },
      ],
      billDiscountPercent: 0,
      hasGiftOrVoucherInCart: false,
      posCustomerId: 'cust-100',
      posCustomerPhone: '9876543210',
    })
    assert.equal(pctResult.eligible, true)
    assert.equal(pctResult.discountAppliedPaise, 50000) // Capped at Rs 500

    const fixedResult = evaluateRewardEligibility({
      campaign: makeCampaign({ discount_type: 'fixed', discount_value: 30000, max_discount_paise: null }),
      coupon: makeCoupon({ discount_type: 'fixed', discount_value: 30000, max_discount_paise: null }),
      cartItems: sampleCart,
      billDiscountPercent: 0,
      hasGiftOrVoucherInCart: false,
      posCustomerId: 'cust-100',
      posCustomerPhone: '9876543210',
    })
    assert.equal(fixedResult.eligible, true)
    assert.equal(fixedResult.discountAppliedPaise, 30000)
  })

  it('blocks redeemed, revoked, expired, unclaimed, and customer-mismatched claims', () => {
    const baseInput = {
      campaign: makeCampaign(),
      cartItems: sampleCart,
      billDiscountPercent: 0,
      hasGiftOrVoucherInCart: false,
      posCustomerId: 'cust-100',
      posCustomerPhone: '9876543210',
    }

    assert.equal(
      evaluateRewardEligibility({ ...baseInput, coupon: makeCoupon({ status: 'redeemed' }) }).errorCode,
      'REWARD_ALREADY_REDEEMED'
    )
    assert.equal(
      evaluateRewardEligibility({ ...baseInput, coupon: makeCoupon({ status: 'revoked' }) }).errorCode,
      'REWARD_REVOKED'
    )
    assert.equal(
      evaluateRewardEligibility({
        ...baseInput,
        coupon: makeCoupon({ redeem_expires_at: new Date(Date.now() - 10_000).toISOString() }),
      }).errorCode,
      'REWARD_EXPIRED'
    )
    assert.equal(
      evaluateRewardEligibility({
        ...baseInput,
        coupon: makeCoupon({ status: 'issued', claimed_at: null }),
      }).errorCode,
      'REWARD_NOT_CLAIMED'
    )
    assert.equal(
      evaluateRewardEligibility({
        ...baseInput,
        coupon: makeCoupon(),
        posCustomerId: 'cust-999',
        posCustomerPhone: '9000011111',
      }).errorCode,
      'CUSTOMER_MISMATCH'
    )
  })

  it('enforces minimum purchase, category/product eligibility, stacking, and reservation locks', () => {
    assert.equal(
      evaluateRewardEligibility({
        campaign: makeCampaign({ min_purchase_paise: 300000 }),
        coupon: makeCoupon({ min_purchase_paise: 300000 }),
        cartItems: sampleCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        posCustomerPhone: '9876543210',
      }).errorCode,
      'MIN_PURCHASE_NOT_REACHED'
    )

    assert.equal(
      evaluateRewardEligibility({
        campaign: makeCampaign({ eligible_category_ids: ['cat-3'] }),
        coupon: makeCoupon(),
        cartItems: sampleCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        posCustomerPhone: '9876543210',
      }).errorCode,
      'PRODUCT_NOT_ELIGIBLE'
    )

    assert.equal(
      evaluateRewardEligibility({
        campaign: makeCampaign({ allow_stacking: false }),
        coupon: makeCoupon(),
        cartItems: sampleCart,
        billDiscountPercent: 10,
        hasGiftOrVoucherInCart: false,
        posCustomerPhone: '9876543210',
      }).errorCode,
      'STACKING_DISABLED'
    )

    assert.equal(
      evaluateRewardEligibility({
        campaign: makeCampaign(),
        coupon: makeCoupon({ status: 'reserved' }),
        cartItems: sampleCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        posCustomerPhone: '9876543210',
        activeSessionId: 'pos-B',
        existingReservationSessionId: 'pos-A',
      }).errorCode,
      'REWARD_RESERVED'
    )
  })
})

describe('Thermal Receipt Security & Formatting (58mm and 80mm)', () => {
  it('renders reward reference and campaign discount without leaking reusable claim tokens', () => {
    for (const widthMm of [58, 80] as const) {
      const html = generateReceiptHtml({
        storeName: "ALAN MEN'S WEAR",
        storeAddress: 'Test Street',
        storePhone: '+91 98400 98400',
        gstin: '33AABCS1234F1Z5',
        invoiceNo: 'INV-TEST-001',
        date: '19 Dec 2026',
        cashier: 'Admin',
        items: [{ name: 'ALAN Linen Shirt', qty: 1, price: 2000, total: 2000 }],
        subtotal: 2000,
        discount: 200,
        tax: 100,
        total: 1800,
        paymentMethod: 'UPI',
        widthMm,
        rewardInfo: {
          campaignName: 'Summer Giveaway',
          rewardCode: 'ALN-RW-8K92AB11',
          discountLabel: '10% OFF',
          discountAmount: 200,
        },
      })
      assert.ok(html.includes('ALAN REWARD REDEEMED'))
      assert.ok(html.includes('Summer Giveaway'))
      assert.ok(html.includes('ALN-RW-8K92AB11'))
      assert.equal(html.includes('ALN1.'), false)
      assert.equal(html.includes('/reward/'), false)
    }
  })
})

describe('Live Neon PostgreSQL API End-to-End Integration', () => {
  const createdCampaignIds: string[] = []
  const createdSaleIds: string[] = []

  async function invokeRouter(opts: {
    method: string
    path: string
    query?: Record<string, string>
    body?: any
    token?: string
  }): Promise<{ status: number; data: any }> {
    const req: ApiRequest = {
      method: opts.method,
      url: opts.path,
      path: opts.path,
      query: opts.query || {},
      headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
      body: opts.body || {},
      ip: '127.0.0.1',
    }
    let outStatus = 200
    let outData: any = null
    const res: ApiResponse = {
      statusCode: 200,
      setHeader() {},
      json(status, data) {
        outStatus = status
        outData = data
      },
    }
    await routeApiRequest(req, res)
    return { status: outStatus, data: outData }
  }

  after(async () => {
    if (!process.env.DATABASE_URL) return
    const sql = getSql()
    for (const sid of createdSaleIds) {
      await sql`DELETE FROM stock_movements WHERE reason LIKE '%TEST%' OR reference LIKE 'INV-TEST-%';`
      await sql`DELETE FROM reward_redemptions WHERE sale_id = ${sid};`
      await sql`DELETE FROM sales WHERE id = ${sid};`
    }
    for (const cid of createdCampaignIds) {
      await sql`DELETE FROM reward_influencers WHERE default_campaign_id = ${cid};`
      await sql`DELETE FROM reward_audit_logs WHERE campaign_id = ${cid};`
      await sql`DELETE FROM reward_claims WHERE campaign_id = ${cid};`
      await sql`DELETE FROM reward_reservations WHERE reward_id IN (SELECT id FROM reward_coupons WHERE campaign_id = ${cid});`
      await sql`DELETE FROM reward_redemptions WHERE campaign_id = ${cid};`
      await sql`DELETE FROM reward_coupons WHERE campaign_id = ${cid};`
      await sql`DELETE FROM reward_campaigns WHERE id = ${cid};`
    }
    await sql`DELETE FROM customers WHERE last_visit = 'Promo Pass Claim';`
  })

  it('enforces RBAC, public claim, dynamic QR, concurrent reservation lock, and atomic double-redemption block against Neon DB', async () => {
    if (!process.env.DATABASE_URL) return

    const sql = getSql()
    const staffRows = await sql`SELECT id, name, role FROM staff WHERE status = 'Active';`
    const adminRow = staffRows.find((s) => String(s.role).toLowerCase().includes('admin'))
    const cashierRow = staffRows.find((s) => String(s.role).toLowerCase().includes('cashier'))
    assert.ok(adminRow, 'Admin staff row must exist in DB')

    const adminToken = signSessionToken(
      { id: adminRow.id, role: adminRow.role, name: adminRow.name },
      getPosAuthSecret()
    )

    // 1. Cashier cannot create campaign (403 Forbidden)
    if (cashierRow) {
      const cashierToken = signSessionToken(
        { id: cashierRow.id, role: cashierRow.role, name: cashierRow.name },
        getPosAuthSecret()
      )
      const denyRes = await invokeRouter({
        method: 'POST',
        path: '/api/rewards/campaigns',
        body: { name: 'Unauthorized Cashier Campaign' },
        token: cashierToken,
      })
      assert.equal(denyRes.status, 403)
    }

    // 2. Admin creates campaign
    const cmpRes = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/campaigns',
      body: {
        name: 'Integration Test Campaign',
        campaignType: 'instagram_giveaway',
        discountType: 'percentage',
        discountValue: 10,
        minPurchaseRupees: 500,
        defaultRewardValidityDays: 7,
      },
      token: adminToken,
    })
    assert.equal(cmpRes.status, 201)
    const campaignId = cmpRes.data.campaignId
    createdCampaignIds.push(campaignId)

    // 3. Admin generates private pass
    const genRes = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/coupons/generate',
      body: {
        campaignId,
        holders: [{ holderName: 'Test Winner', phone: '9876543210', instagramUsername: '@alan_test' }],
      },
      token: adminToken,
    })
    assert.equal(genRes.status, 201)
    const issued = genRes.data.rewards[0]
    const rawClaimToken = issued.claimUrl.split('/reward/')[1]

    // 4. Customer opens unclaimed link -> state 'unclaimed', then claims -> 'available', then gets 60s dynamic QR
    const getUnclaimed = await invokeRouter({
      method: 'GET',
      path: '/api/rewards/public/claim',
      query: { token: rawClaimToken },
    })
    assert.equal(getUnclaimed.data.reward.state, 'unclaimed')

    const claimAct = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/public/claim',
      body: { token: rawClaimToken },
    })
    assert.equal(claimAct.data.reward.state, 'available')

    const qrRes = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/public/qr',
      body: { token: rawClaimToken },
    })
    assert.equal(qrRes.status, 200)
    assert.ok(qrRes.data.qrToken.startsWith('ALN1.'))

    // 5. Session A reserves QR; Session B concurrent scan of same QR is blocked (400 REWARD_RESERVED)
    const testCart = [
      { productId: 'ad-hoc-shirt', categoryId: 'cat-2', unitPrice: 2000, discountAmount: 0, qty: 1, gstPercent: 5 },
    ]
    const rsvA = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/pos/reserve',
      body: {
        qrInput: qrRes.data.qrToken,
        sessionId: 'sess-A',
        cartItems: testCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        customerPhone: '9876543210',
      },
      token: adminToken,
    })
    assert.equal(rsvA.status, 200)
    assert.equal(rsvA.data.reservation.discountAppliedRupees, 200)

    const rsvB = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/pos/reserve',
      body: {
        qrInput: qrRes.data.qrToken,
        sessionId: 'sess-B',
        cartItems: testCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        customerPhone: '9876543210',
      },
      token: adminToken,
    })
    assert.equal(rsvB.status, 400)
    assert.equal(rsvB.data.errorCode, 'REWARD_RESERVED')

    // 6. Atomic redemption commits sale + closes reward; second attempt rejected
    const saleId = generateId('sale-test')
    createdSaleIds.push(saleId)
    const redeemOk = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/pos/redeem',
      body: {
        idempotencyKey: `idem-test-${Date.now()}`,
        reservationId: rsvA.data.reservation.reservationId,
        sessionId: 'sess-A',
        dmVerifiedByCashier: true,
        sale: {
          id: saleId,
          invoiceNo: `INV-TEST-${Date.now()}`,
          customerName: 'Test Winner',
          customerPhone: '9876543210',
          paymentMethod: 'UPI',
          items: testCart,
        },
      },
      token: adminToken,
    })
    assert.equal(redeemOk.status, 200)
    assert.equal(redeemOk.data.redemption.discountAppliedRupees, 200)

    // Repeat scan after redemption must reject as REWARD_ALREADY_REDEEMED
    const rsvAfter = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/pos/reserve',
      body: {
        qrInput: qrRes.data.qrToken,
        sessionId: 'sess-C',
        cartItems: testCart,
        billDiscountPercent: 0,
        hasGiftOrVoucherInCart: false,
        customerPhone: '9876543210',
      },
      token: adminToken,
    })
    assert.equal(rsvAfter.status, 400)
    assert.equal(rsvAfter.data.errorCode, 'REWARD_ALREADY_REDEEMED')
  })

  it('creates an Influencer Promo QR, lets followers claim once per mobile, and blocks duplicate phone claims', async () => {
    if (!process.env.DATABASE_URL) return

    const sql = getSql()
    const adminRow = (await sql`SELECT id, name, role FROM staff WHERE status = 'Active';`).find((s) =>
      String(s.role).toLowerCase().includes('admin')
    )
    assert.ok(adminRow)
    const adminToken = signSessionToken(
      { id: adminRow.id, role: adminRow.role, name: adminRow.name },
      getPosAuthSecret()
    )

    const infRes = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/influencers',
      body: { name: 'Integration Influencer', instagramHandle: '@inf_test', discountPercent: 15, maxRewards: 20 },
      token: adminToken,
    })
    assert.equal(infRes.status, 201)
    const inf = infRes.data.influencer
    createdCampaignIds.push(inf.campaignId)

    const promoView = await invokeRouter({
      method: 'GET',
      path: '/api/rewards/public/promo',
      query: { slug: inf.promoSlug },
    })
    assert.equal(promoView.status, 200)
    assert.equal(promoView.data.promo.discountPercent, 15)

    const uniquePhone = `9${String(Date.now()).slice(-9)}`
    const claim1 = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/public/promo/claim',
      body: { slug: inf.promoSlug, holderName: 'Follower One', phone: uniquePhone },
    })
    assert.equal(claim1.status, 201)
    assert.ok(claim1.data.claimToken)

    const dupClaim = await invokeRouter({
      method: 'POST',
      path: '/api/rewards/public/promo/claim',
      body: { slug: inf.promoSlug, holderName: 'Follower One Retry', phone: uniquePhone },
    })
    assert.equal(dupClaim.status, 409)
  })
})
