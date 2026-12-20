import assert from 'node:assert/strict'
import { describe, it, after } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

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
  generateExclusiveCouponCode,
  generateId,
  hashPassword,
  normalizeCouponCode,
  signSessionToken,
  verifyPassword,
} from '../server/crypto.ts'
import { computeCouponDisplayStatus, evaluateCouponEligibility } from '../server/couponRules.ts'
import { generateReceiptHtml } from '../apps/desktop/src/utils/receiptGenerator.ts'
import { formatWhatsAppReceipt } from '../apps/desktop/src/utils/whatsapp.ts'
import { getSql } from '../server/db.ts'
import { routeApiRequest } from '../server/router.ts'
import { getPosAuthSecret } from '../server/config.ts'
import type { ApiRequest, ApiResponse } from '../server/http.ts'

function makeCoupon(overrides: Record<string, any> = {}) {
  const now = Date.now()
  return {
    id: 'cpn-test-1',
    coupon_name: 'Arun 10% Public Offer',
    coupon_code: 'ARUN10',
    coupon_type: 'public' as const,
    influencer_id: 'inf-1',
    assigned_customer_id: null,
    assigned_customer_name: null,
    assigned_customer_phone: null,
    discount_percent: 10,
    min_purchase_paise: 0,
    max_discount_paise: null,
    starts_at: new Date(now - 3600_000).toISOString(),
    expires_at: new Date(now + 7 * 86400_000).toISOString(),
    max_redemptions: 50,
    redemption_count: 0,
    one_per_customer: false,
    allow_stacking: false,
    status: 'active' as const,
    ...overrides,
  }
}

describe('ALAN Influencer & Coupon Validation Engine', () => {
  const sampleCart = [
    { productId: 'prod-1', unitPricePaise: 200000, qty: 1, itemDiscountPaise: 0, gstPercent: 5 },
  ]

  it('generates CSPRNG ALAN-XXXXXX exclusive codes and normalizes inputs', () => {
    const c1 = generateExclusiveCouponCode()
    const c2 = generateExclusiveCouponCode()
    assert.match(c1, /^ALAN-[A-Z0-9]{6}$/)
    assert.notEqual(c1, c2)
    assert.equal(normalizeCouponCode('  arun 10 '), 'ARUN10')
    assert.equal(
      normalizeCouponCode('https://alan-clothing.vercel.app/?coupon=ALAN-X7K9P2'),
      'ALAN-X7K9P2'
    )
    assert.equal(normalizeCouponCode('/?code=arun10'), 'ARUN10')
  })

  it('validates 1% to 100% public & exclusive coupons with caps and minimums', () => {
    const r1 = evaluateCouponEligibility({
      coupon: makeCoupon({ discount_percent: 1 }),
      cartItems: sampleCart,
      manualDiscountPercent: 0,
      hasGiftOrVoucher: false,
    })
    assert.equal(r1.valid, true)
    assert.equal(r1.discountAppliedPaise, 2000)

    const r100 = evaluateCouponEligibility({
      coupon: makeCoupon({ discount_percent: 100 }),
      cartItems: sampleCart,
      manualDiscountPercent: 0,
      hasGiftOrVoucher: false,
    })
    assert.equal(r100.valid, true)
    assert.equal(r100.discountAppliedPaise, 200000)

    const capped = evaluateCouponEligibility({
      coupon: makeCoupon({ discount_percent: 50, max_discount_paise: 30000 }),
      cartItems: sampleCart,
      manualDiscountPercent: 0,
      hasGiftOrVoucher: false,
    })
    assert.equal(capped.valid, true)
    assert.equal(capped.discountAppliedPaise, 30000)
  })

  it('rejects expired, disabled, scheduled, limit-reached, and already-redeemed coupons', () => {
    const now = new Date()
    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ expires_at: new Date(now.getTime() - 1000).toISOString() }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
        now,
      }).message,
      'This coupon has expired.'
    )

    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ status: 'inactive' }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
      }).message,
      'Invalid or inactive coupon.'
    )

    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ coupon_type: 'exclusive', max_redemptions: 1, redemption_count: 1 }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
      }).message,
      'This coupon has already been redeemed.'
    )

    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ coupon_type: 'public', max_redemptions: 5, redemption_count: 5 }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
      }).message,
      'Redemption limit reached.'
    )

    assert.equal(
      computeCouponDisplayStatus(
        makeCoupon({ starts_at: new Date(now.getTime() + 60_000).toISOString() }),
        now
      ),
      'Scheduled'
    )
  })

  it('enforces customer assignment, one-per-customer, and stacking prevention', () => {
    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({
          coupon_type: 'exclusive',
          max_redemptions: 1,
          assigned_customer_phone: '9876543210',
        }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
        customerPhone: '9000011111',
      }).message,
      'This coupon belongs to another customer.'
    )

    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ one_per_customer: true }),
        cartItems: sampleCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
        customerPhone: '9876543210',
        customerAlreadyRedeemedCount: 1,
      }).message,
      'This customer has already used this coupon.'
    )

    assert.equal(
      evaluateCouponEligibility({
        coupon: makeCoupon({ allow_stacking: false }),
        cartItems: sampleCart,
        manualDiscountPercent: 10,
        hasGiftOrVoucher: false,
      }).errorCode,
      'STACKING_DISABLED'
    )
  })
})

describe('ALAN Branding, UPI QR Payload & Thermal Receipt Security', () => {
  it('prints ALAN branding and coupon details on 58mm and 80mm thermal receipts & WhatsApp', () => {
    for (const widthMm of [58, 80] as const) {
      const html = generateReceiptHtml({
        storeName: 'ALAN',
        storeAddress: 'Main Road',
        storePhone: '+91 98400 98400',
        gstin: '33AABCS1234F1Z5',
        invoiceNo: 'INV-ALAN-100',
        date: '20 Dec 2026',
        cashier: 'Admin',
        items: [{ name: 'ALAN Linen Shirt', qty: 1, price: 2000, total: 2000 }],
        subtotal: 2000,
        discount: 200,
        tax: 90,
        total: 1890,
        paymentMethod: 'UPI',
        widthMm,
        couponInfo: {
          couponName: 'Arun 10%',
          couponCode: 'ARUN10',
          influencerName: 'Arun Style',
          discountPercent: 10,
          discountAmount: 200,
        },
      })
      assert.ok(html.includes('COUPON APPLIED'))
      assert.ok(html.includes('ARUN10'))
      assert.ok(html.includes('Arun Style'))
      assert.equal(html.toLowerCase().includes('alan clothing'), false)
      assert.equal(html.toLowerCase().includes("men's wear"), false)
    }

    const wa = formatWhatsAppReceipt({
      id: 's1',
      invoiceNo: 'INV-ALAN-100',
      date: '20 Dec 2026',
      customerName: 'Arun',
      items: [{ productId: 'p1', productName: 'Shirt', sku: 'S1', price: 2000, qty: 1, discount: 0, gstPercent: 5, total: 2000 }],
      subtotal: 2000,
      itemDiscountTotal: 0,
      billDiscount: 200,
      couponCode: 'ARUN10',
      couponDiscount: 200,
      taxTotal: 90,
      grandTotal: 1890,
      paymentMethod: 'UPI',
      cashierName: 'Admin',
      status: 'Completed',
    })
    assert.ok(wa.includes('*ALAN*'))
    assert.ok(wa.includes('ARUN10'))
    assert.equal(wa.toLowerCase().includes("men's wear"), false)
  })
})

describe('Live Neon PostgreSQL Influencer, Coupon & Checkout Integration', () => {
  const createdInfluencerIds: string[] = []
  const createdCouponIds: string[] = []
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
      await sql`DELETE FROM stock_movements WHERE reference LIKE 'INV-CPN-TEST-%';`
      await sql`DELETE FROM coupon_redemptions WHERE sale_id = ${sid};`
      await sql`DELETE FROM sales WHERE id = ${sid};`
    }
    for (const cid of createdCouponIds) {
      await sql`DELETE FROM coupon_audit_logs WHERE coupon_id = ${cid};`
      await sql`DELETE FROM coupon_redemptions WHERE coupon_id = ${cid};`
      await sql`DELETE FROM coupons WHERE id = ${cid};`
    }
    for (const iid of createdInfluencerIds) {
      await sql`DELETE FROM coupon_audit_logs WHERE influencer_id = ${iid};`
      await sql`DELETE FROM influencers WHERE id = ${iid};`
    }
  })

  it('supports Influencer CRUD, Public & Exclusive coupon checkout, idempotency, zero-value 100% bills, and audited reinstatement', async () => {
    if (!process.env.DATABASE_URL) return

    const sql = getSql()
    const staffRows = await sql`SELECT id, name, role FROM staff WHERE status = 'Active';`
    const adminRow = staffRows.find((s) => String(s.role).toLowerCase().includes('admin'))
    const cashierRow = staffRows.find((s) => String(s.role).toLowerCase().includes('cashier'))
    assert.ok(adminRow)

    const adminToken = signSessionToken(
      { id: adminRow.id, role: adminRow.role, name: adminRow.name },
      getPosAuthSecret()
    )

    if (cashierRow) {
      const cashierToken = signSessionToken(
        { id: cashierRow.id, role: cashierRow.role, name: cashierRow.name },
        getPosAuthSecret()
      )
      const denyCreate = await invokeRouter({
        method: 'POST',
        path: '/api/coupons',
        body: { couponName: 'Cashier Attempt', couponType: 'public', discountPercent: 10 },
        token: cashierToken,
      })
      assert.equal(denyCreate.status, 403)
    }

    // 1. Create Influencer
    const infRes = await invokeRouter({
      method: 'POST',
      path: '/api/influencers',
      body: { name: 'Arun Creator', instagramUsername: '@arun_test', phone: '9876543210' },
      token: adminToken,
    })
    assert.equal(infRes.status, 201)
    const influencerId = infRes.data.influencerId
    createdInfluencerIds.push(influencerId)

    // 2. Create Exclusive Single-Use Coupon
    const exCode = `ALAN-${Date.now().toString().slice(-6)}`
    const cpnRes = await invokeRouter({
      method: 'POST',
      path: '/api/coupons',
      body: {
        couponName: 'Arun Giveaway 100%',
        couponCode: exCode,
        couponType: 'exclusive',
        influencerId,
        discountPercent: 100,
      },
      token: adminToken,
    })
    assert.equal(cpnRes.status, 201)
    const couponId = cpnRes.data.couponId
    createdCouponIds.push(couponId)

    // 2b. Public Coupon Pass endpoint lookup (no auth required)
    const pubRes = await invokeRouter({
      method: 'GET',
      path: `/api/public/coupon/${encodeURIComponent(exCode)}`,
    })
    assert.equal(pubRes.status, 200)
    assert.equal(pubRes.data.coupon.couponCode, exCode)
    assert.equal(pubRes.data.coupon.displayStatus, 'Active')

    // 3. Validate via scanned URL without consuming
    const testCart = [{ productId: 'adhoc-tee', unitPrice: 1000, discountAmount: 0, qty: 1, gstPercent: 5 }]
    const valRes = await invokeRouter({
      method: 'POST',
      path: '/api/coupons/validate',
      body: {
        couponCode: `https://alan-clothing.vercel.app/?coupon=${exCode}`,
        cartItems: testCart,
        manualDiscountPercent: 0,
        hasGiftOrVoucher: false,
        customerPhone: '9876500001',
      },
      token: adminToken,
    })
    assert.equal(valRes.status, 200)
    assert.equal(valRes.data.coupon.discountAmountRupees, 1000)

    // 4. Atomic checkout for 100% Zero-Value Invoice + Idempotency replay
    const saleId = generateId('sale-cpn-test')
    const invNo = `INV-CPN-TEST-${Date.now()}`
    const idemKey = `idem-cpn-${Date.now()}`
    createdSaleIds.push(saleId)

    const checkout1 = await invokeRouter({
      method: 'POST',
      path: '/api/coupons/checkout',
      body: {
        idempotencyKey: idemKey,
        couponCode: exCode,
        sale: { id: saleId, invoiceNo: invNo, customerName: 'Winner', customerPhone: '9876500001', items: testCart },
      },
      token: adminToken,
    })
    assert.equal(checkout1.status, 200)
    assert.equal(checkout1.data.checkout.grandTotalRupees, 0)
    assert.equal(checkout1.data.checkout.paymentMethod, 'Zero-Value Invoice')

    // Replay with exact same idempotencyKey succeeds safely without double redeeming
    const replay = await invokeRouter({
      method: 'POST',
      path: '/api/coupons/checkout',
      body: {
        idempotencyKey: idemKey,
        couponCode: exCode,
        sale: { id: saleId, invoiceNo: invNo, customerName: 'Winner', customerPhone: '9876500001', items: testCart },
      },
      token: adminToken,
    })
    assert.equal(replay.status, 200)
    assert.equal(replay.data.idempotentReplay, true)

    // 5. Repeat validation or checkout with different idempotencyKey must be rejected
    const secondAttempt = await invokeRouter({
      method: 'POST',
      path: '/api/coupons/validate',
      body: { couponCode: exCode, cartItems: testCart, manualDiscountPercent: 0, hasGiftOrVoucher: false, customerPhone: '9876500002' },
      token: adminToken,
    })
    assert.equal(secondAttempt.status, 400)
    assert.equal(secondAttempt.data.error, 'This coupon has already been redeemed.')

    // 6. Admin audited reinstatement restores single credit for refund handling
    const redemptionId = checkout1.data.checkout.redemptionId
    const reinstate = await invokeRouter({
      method: 'POST',
      path: `/api/coupons/redemptions/${redemptionId}/reinstate`,
      body: { reason: 'Full refund verified by Store Admin' },
      token: adminToken,
    })
    assert.equal(reinstate.status, 200)

    const afterReinstate = await invokeRouter({
      method: 'POST',
      path: '/api/coupons/validate',
      body: { couponCode: exCode, cartItems: testCart, manualDiscountPercent: 0, hasGiftOrVoucher: false, customerPhone: '9876500001' },
      token: adminToken,
    })
    assert.equal(afterReinstate.status, 200)
  })
})
