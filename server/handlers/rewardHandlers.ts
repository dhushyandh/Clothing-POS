import { getPublicAppUrl, getQrSigningSecret } from '../config.ts'
import {
  generateId,
  generateRewardCode,
  generateSecureClaimToken,
  hashIp,
  hashToken,
  maskPhone,
  normalizeInstagramHandle,
  normalizePhone,
  signDynamicQrToken,
  verifyDynamicQrToken,
} from '../crypto.ts'
import { getSql, withTransaction } from '../db.ts'
import { requireStaffAuth, type AuthenticatedStaff } from '../auth.ts'
import type { ApiRequest, ApiResponse } from '../http.ts'
import { checkRateLimit } from '../rateLimit.ts'
import {
  evaluateRewardEligibility,
  formatDiscountLabel,
  type CampaignRulesRecord,
  type CouponRulesRecord,
  type EvaluatedCartItem,
} from '../rewardRules.ts'

type PublicState =
  | 'unclaimed'
  | 'claimed'
  | 'available'
  | 'reserved'
  | 'redeemed'
  | 'expired'
  | 'revoked'
  | 'invalid_link'

function computePublicState(coupon: any, campaign: any, now = new Date()): PublicState {
  if (coupon.status === 'revoked') return 'revoked'
  if (coupon.status === 'redeemed') return 'redeemed'
  const redeemExp = new Date(coupon.redeem_expires_at).getTime()
  const claimExp = new Date(coupon.claim_expires_at).getTime()
  const campEnd = new Date(campaign.ends_at).getTime()
  const nowMs = now.getTime()

  if (coupon.status === 'expired' || nowMs > redeemExp || nowMs > campEnd) {
    return 'expired'
  }
  if (!coupon.claimed_at && coupon.status === 'issued') {
    if (nowMs > claimExp) return 'expired'
    return 'unclaimed'
  }
  if (coupon.status === 'reserved') return 'reserved'
  if (coupon.status === 'claimed') return 'claimed'
  return 'available'
}

function buildPublicRewardView(row: any, now = new Date()) {
  const state = computePublicState(row, row, now)
  const discountLabel = formatDiscountLabel(row.discount_type, Number(row.discount_value))
  const canClaim = state === 'unclaimed' && row.campaign_status === 'active'
  const canShowQr =
    (state === 'available' || state === 'claimed' || state === 'reserved') &&
    row.campaign_status === 'active'

  return {
    state,
    canClaim,
    canShowQr,
    rewardId: row.id,
    rewardCode: row.reward_code,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    campaignDescription: row.campaign_description || '',
    campaignType: row.campaign_type,
    bannerUrl: row.banner_url || '',
    influencerName: row.influencer_name || '',
    instagramReelUrl: row.instagram_reel_url || '',
    holderName: row.holder_name,
    holderPhoneMasked: row.holder_phone_masked || maskPhone(row.holder_phone_normalized),
    instagramUsername: row.instagram_username ? `@${normalizeInstagramHandle(row.instagram_username)}` : '',
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    discountLabel,
    maxDiscountPaise: row.max_discount_paise !== null ? Number(row.max_discount_paise) : null,
    minPurchasePaise: Number(row.min_purchase_paise || 0),
    allowStacking: Boolean(row.allow_stacking),
    termsAndConditions:
      row.terms_and_conditions ||
      'Valid for single in-store redemption at ALAN. Non-transferable and cannot be combined with other offers unless stated.',
    issuedAt: row.issued_at,
    claimExpiresAt: row.claim_expires_at,
    redeemExpiresAt: row.redeem_expires_at,
    claimedAt: row.claimed_at,
    redeemedAt: row.redeemed_at,
    revokedAt: row.revoked_at,
    campaignStatus: row.campaign_status,
  }
}

async function writeAuditLog(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  entry: {
    eventType: string
    severity?: 'info' | 'warning' | 'critical'
    rewardId?: string | null
    campaignId?: string | null
    actorType: 'admin' | 'cashier' | 'customer' | 'system'
    actorId?: string | null
    actorName?: string | null
    ipHash?: string | null
    details?: Record<string, any>
  }
) {
  await queryFn(
    `INSERT INTO reward_audit_logs (
       id, event_type, severity, reward_id, campaign_id,
       actor_type, actor_id, actor_name, ip_hash, details
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
    [
      generateId('aud'),
      entry.eventType,
      entry.severity || 'info',
      entry.rewardId || null,
      entry.campaignId || null,
      entry.actorType,
      entry.actorId || null,
      entry.actorName || null,
      entry.ipHash || null,
      JSON.stringify(entry.details || {}),
    ]
  )
}

function parseCampaignRow(row: any): CampaignRulesRecord {
  const toArray = (v: any): string[] => {
    if (Array.isArray(v)) return v.map(String)
    if (typeof v === 'string') {
      try {
        const parsed = JSON.parse(v)
        return Array.isArray(parsed) ? parsed.map(String) : []
      } catch {
        return []
      }
    }
    return []
  }

  return {
    id: row.id,
    name: row.name,
    status: row.status,
    discount_type: row.discount_type,
    discount_value: Number(row.discount_value),
    max_discount_paise: row.max_discount_paise !== null ? Number(row.max_discount_paise) : null,
    min_purchase_paise: Number(row.min_purchase_paise || 0),
    allow_stacking: Boolean(row.allow_stacking),
    eligible_category_ids: toArray(row.eligible_category_ids),
    eligible_product_ids: toArray(row.eligible_product_ids),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
  }
}

function parseCouponRow(row: any): CouponRulesRecord {
  return {
    id: row.id,
    reward_code: row.reward_code,
    campaign_id: row.campaign_id,
    customer_id: row.customer_id || null,
    holder_name: row.holder_name,
    holder_phone_normalized: row.holder_phone_normalized || null,
    discount_type: row.discount_type,
    discount_value: Number(row.discount_value),
    max_discount_paise: row.max_discount_paise !== null ? Number(row.max_discount_paise) : null,
    min_purchase_paise: Number(row.min_purchase_paise || 0),
    status: row.status,
    claim_expires_at: row.claim_expires_at,
    redeem_expires_at: row.redeem_expires_at,
    claimed_at: row.claimed_at || null,
  }
}

/**
 * Enriches frontend cart items with authoritative pricing & categories from Neon products table
 * when the product exists in DB, preventing frontend price/category spoofing.
 */
async function buildAuthoritativeCartItems(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  rawItems: any[]
): Promise<EvaluatedCartItem[]> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return []

  const productIds = Array.from(
    new Set(
      rawItems
        .map((i) => String(i.productId || i.product?.id || '').trim())
        .filter((id) => id && !id.startsWith('gift-'))
    )
  )

  const dbProducts = new Map<string, { sellingPrice: number; categoryId: string; gstPercent: number }>()
  if (productIds.length > 0) {
    const res = await queryFn(
      `SELECT id, CAST(selling_price AS FLOAT) as selling_price, category_id, CAST(gst_percent AS FLOAT) as gst_percent
       FROM products WHERE id = ANY($1::varchar[])`,
      [productIds]
    )
    for (const r of res.rows) {
      dbProducts.set(String(r.id), {
        sellingPrice: Number(r.selling_price || 0),
        categoryId: String(r.category_id || ''),
        gstPercent: Number(r.gst_percent || 0),
      })
    }
  }

  const result: EvaluatedCartItem[] = []
  for (const item of rawItems) {
    const productId = String(item.productId || item.product?.id || '').trim()
    if (!productId || productId.startsWith('gift-')) continue
    const qty = Math.max(1, Math.floor(Number(item.qty || 1)))
    const dbMatch = dbProducts.get(productId)
    const unitPriceRupees = dbMatch
      ? dbMatch.sellingPrice
      : Math.max(0, Number(item.unitPrice || item.product?.sellingPrice || 0))
    const categoryId = dbMatch
      ? dbMatch.categoryId
      : String(item.categoryId || item.product?.categoryId || '')
    const gstPercent = dbMatch
      ? dbMatch.gstPercent
      : Math.max(0, Number(item.gstPercent || item.product?.gstPercent || 0))
    const itemDiscountRupees = Math.max(
      0,
      Math.min(unitPriceRupees, Number(item.discountAmount ?? item.discount ?? 0))
    )

    result.push({
      productId,
      categoryId,
      unitPricePaise: Math.round(unitPriceRupees * 100),
      qty,
      itemDiscountPaise: Math.round(itemDiscountRupees * 100),
      gstPercent,
    })
  }

  return result
}

function buildInstagramDmMessage(opts: {
  holderName: string
  campaignName: string
  discountLabel: string
  claimUrl: string
  expiresAt: string | Date
}): string {
  const expiryStr = new Date(opts.expiresAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  return [
    `Congratulations ${opts.holderName}!`,
    ``,
    `You've unlocked an exclusive ALAN reward (${opts.discountLabel}) from ${opts.campaignName}.`,
    ``,
    `Open your private reward pass below and present the live dynamic QR code at the ALAN billing counter:`,
    opts.claimUrl,
    ``,
    `Valid until: ${expiryStr} (In-store redemption only, non-transferable).`,
    `— Team ALAN`,
  ].join('\n')
}

function buildPublicClaimUrl(req: ApiRequest, rawToken: string): string {
  const hostHeader = Array.isArray(req.headers['x-forwarded-host'])
    ? req.headers['x-forwarded-host'][0]
    : req.headers['x-forwarded-host'] || (Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host)
  const protoHeader = Array.isArray(req.headers['x-forwarded-proto'])
    ? req.headers['x-forwarded-proto'][0]
    : req.headers['x-forwarded-proto']
  const base = getPublicAppUrl(hostHeader, protoHeader)
  return `${base}/reward/${rawToken}`
}

async function expireStaleReservationsTx(queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>) {
  const expiredRes = await queryFn(
    `UPDATE reward_reservations
     SET status = 'expired',
         released_at = CURRENT_TIMESTAMP,
         release_reason = 'Checkout reservation expired automatically'
     WHERE status = 'active' AND expires_at < CURRENT_TIMESTAMP
     RETURNING reward_id;`
  )
  const rewardIds = expiredRes.rows.map((r) => r.reward_id)
  if (rewardIds.length > 0) {
    await queryFn(
      `UPDATE reward_coupons
       SET status = CASE WHEN claimed_at IS NOT NULL THEN 'available' ELSE 'issued' END,
           reserved_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ANY($1::varchar[]) AND status = 'reserved';`,
      [rewardIds]
    )
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 1. PUBLIC CUSTOMER REWARD ENDPOINTS
 * ────────────────────────────────────────────────────────────────────────── */

export async function handlePublicGetClaim(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`pub_claim:${hashIp(req.ip)}`, 45, 60)
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      state: 'network_error',
      error: `Too many requests. Please wait ${rl.retryAfterSeconds} seconds.`,
    })
  }

  const token = String(req.query.token || '').trim()
  if (!token || token.length < 16) {
    return res.json(200, {
      success: false,
      state: 'invalid_link',
      error: 'Invalid or incomplete reward link.',
    })
  }

  try {
    const sql = getSql()
    const tokenHash = hashToken(token)
    const rows = await sql`
      SELECT
        rc.*,
        camp.name as campaign_name,
        camp.description as campaign_description,
        camp.campaign_type,
        camp.banner_url,
        camp.influencer_name,
        camp.instagram_reel_url,
        camp.allow_stacking,
        camp.terms_and_conditions,
        camp.status as campaign_status,
        camp.ends_at as ends_at
      FROM reward_coupons rc
      JOIN reward_campaigns camp ON camp.id = rc.campaign_id
      WHERE rc.claim_token_hash = ${tokenHash}
      LIMIT 1;
    `

    if (!rows[0]) {
      return res.json(200, {
        success: false,
        state: 'invalid_link',
        error: 'This reward link is invalid, regenerated, or does not exist.',
      })
    }

    const row = rows[0]
    const view = buildPublicRewardView(row)
    return res.json(200, {
      success: true,
      reward: view,
    })
  } catch (err: any) {
    return res.json(500, {
      success: false,
      state: 'network_error',
      error: err?.message || 'Unable to load reward right now.',
    })
  }
}

export async function handlePublicClaimReward(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`pub_claim_act:${hashIp(req.ip)}`, 20, 60)
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      error: `Too many claim requests. Retry in ${rl.retryAfterSeconds}s.`,
    })
  }

  const token = String(req.body?.token || '').trim()
  if (!token || token.length < 16) {
    return res.json(400, { success: false, state: 'invalid_link', error: 'Invalid claim token.' })
  }

  try {
    const tokenHash = hashToken(token)
    const ua = String(req.headers['user-agent'] || '').slice(0, 240)
    const ipH = hashIp(req.ip)

    const result = await withTransaction(async (client) => {
      const resCoupon = await client.query(
        `SELECT rc.*, camp.name as campaign_name, camp.description as campaign_description,
                camp.campaign_type, camp.banner_url, camp.influencer_name, camp.instagram_reel_url,
                camp.allow_stacking, camp.terms_and_conditions, camp.status as campaign_status,
                camp.ends_at as ends_at
         FROM reward_coupons rc
         JOIN reward_campaigns camp ON camp.id = rc.campaign_id
         WHERE rc.claim_token_hash = $1
         FOR UPDATE OF rc;`,
        [tokenHash]
      )
      const row = resCoupon.rows[0]
      if (!row) {
        return { status: 200, body: { success: false, state: 'invalid_link', error: 'Invalid reward link.' } }
      }

      const currentState = computePublicState(row, row)
      if (currentState === 'revoked' || currentState === 'redeemed' || currentState === 'expired') {
        return {
          status: 200,
          body: {
            success: false,
            state: currentState,
            reward: buildPublicRewardView(row),
            error: `Reward cannot be claimed because it is ${currentState}.`,
          },
        }
      }

      if (row.campaign_status !== 'active') {
        return {
          status: 200,
          body: {
            success: false,
            state: currentState,
            reward: buildPublicRewardView(row),
            error: 'This campaign is not currently active.',
          },
        }
      }

      if (!row.claimed_at || row.status === 'issued') {
        const upd = await client.query(
          `UPDATE reward_coupons
           SET status = 'available',
               claimed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *;`,
          [row.id]
        )
        const updatedRow = { ...row, ...upd.rows[0] }

        await client.query(
          `INSERT INTO reward_claims (id, reward_id, campaign_id, claim_ip_hash, user_agent_summary)
           VALUES ($1, $2, $3, $4, $5);`,
          [generateId('clm'), row.id, row.campaign_id, ipH, ua]
        )

        await writeAuditLog((q, p) => client.query(q, p), {
          eventType: 'REWARD_CLAIMED',
          severity: 'info',
          rewardId: row.id,
          campaignId: row.campaign_id,
          actorType: 'customer',
          actorName: row.holder_name,
          ipHash: ipH,
          details: { rewardCode: row.reward_code },
        })

        return {
          status: 200,
          body: {
            success: true,
            reward: buildPublicRewardView(updatedRow),
          },
        }
      }

      // Already claimed — return current available state idempotently
      return {
        status: 200,
        body: {
          success: true,
          reward: buildPublicRewardView(row),
        },
      }
    })

    return res.json(result.status, result.body)
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to claim reward' })
  }
}

export async function handlePublicDynamicQr(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`pub_qr:${hashIp(req.ip)}`, 60, 60)
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      error: `QR refresh throttled. Retry in ${rl.retryAfterSeconds}s.`,
    })
  }

  const token = String(req.body?.token || req.query.token || '').trim()
  if (!token || token.length < 16) {
    return res.json(400, { success: false, error: 'Invalid claim token.' })
  }

  try {
    const sql = getSql()
    const tokenHash = hashToken(token)
    const rows = await sql`
      SELECT rc.*, camp.status as campaign_status, camp.ends_at as ends_at
      FROM reward_coupons rc
      JOIN reward_campaigns camp ON camp.id = rc.campaign_id
      WHERE rc.claim_token_hash = ${tokenHash}
      LIMIT 1;
    `
    const row = rows[0]
    if (!row) {
      return res.json(404, { success: false, state: 'invalid_link', error: 'Invalid reward link.' })
    }

    const state = computePublicState(row, row)
    if (state !== 'available' && state !== 'claimed' && state !== 'reserved') {
      return res.json(400, {
        success: false,
        state,
        error:
          state === 'unclaimed'
            ? 'Claim this reward first to generate a live store QR code.'
            : `Dynamic QR unavailable: reward is ${state}.`,
      })
    }

    if (row.campaign_status !== 'active') {
      return res.json(400, {
        success: false,
        state,
        error: 'Campaign is currently paused or inactive.',
      })
    }

    const nowUnix = Math.floor(Date.now() / 1000)
    const ttlSeconds = 60
    const { qrToken } = signDynamicQrToken(row.id, getQrSigningSecret(), nowUnix, ttlSeconds)

    return res.json(200, {
      success: true,
      qrToken,
      expiresInSeconds: ttlSeconds,
      issuedAt: new Date(nowUnix * 1000).toISOString(),
      expiresAt: new Date((nowUnix + ttlSeconds) * 1000).toISOString(),
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to generate QR code' })
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 2. POS BILLING REWARD ENDPOINTS (RESERVE / REVALIDATE / RELEASE / ATOMIC REDEEM)
 * ────────────────────────────────────────────────────────────────────────── */

function extractLookupTarget(qrInputRaw: string):
  | { ok: true; mode: 'dynamic_qr' | 'manual_code'; rewardId?: string; rewardCode?: string }
  | { ok: false; errorCode: string; errorMessage: string; suspectedRewardId?: string; suspectedTamper?: boolean } {
  const input = String(qrInputRaw || '').trim()
  if (!input) {
    return { ok: false, errorCode: 'INVALID_QR_TOKEN', errorMessage: 'Scan a dynamic reward QR or enter reward reference.' }
  }

  if (input.startsWith('ALN1.')) {
    const verified = verifyDynamicQrToken(input, getQrSigningSecret())
    if (!verified.valid || !verified.payload) {
      if (verified.reason === 'expired') {
        return {
          ok: false,
          errorCode: 'QR_TOKEN_EXPIRED',
          errorMessage: 'Dynamic QR expired (60-second limit). Ask the customer to let their QR refresh and scan again.',
          suspectedRewardId: verified.suspectedRewardId || verified.payload?.rid,
        }
      }
      return {
        ok: false,
        errorCode: 'INVALID_QR_TOKEN',
        errorMessage: 'Invalid or manipulated QR token detected.',
        suspectedRewardId: verified.suspectedRewardId,
        suspectedTamper: true,
      }
    }
    return { ok: true, mode: 'dynamic_qr', rewardId: verified.payload.rid }
  }

  const normalized = input.toUpperCase()
  if (/^ALN-RW-[A-Z0-9]{4,16}$/.test(normalized)) {
    return { ok: true, mode: 'manual_code', rewardCode: normalized }
  }

  return {
    ok: false,
    errorCode: 'INVALID_QR_TOKEN',
    errorMessage: 'Unrecognized reward format. Scan the customer dynamic ALAN QR or enter ALN-RW-XXXXXXXX.',
  }
}

export async function handlePosReserveReward(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const rl = await checkRateLimit(`pos_scan:${staff.id}`, 60, 60)
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      errorCode: 'RATE_LIMITED',
      error: `Too many reward scan attempts. Retry in ${rl.retryAfterSeconds}s.`,
    })
  }

  const body = req.body || {}
  const sessionId = String(body.sessionId || '').trim()
  const terminalId = String(body.terminalId || 'Counter-01').slice(0, 60)
  const qrInput = String(body.qrInput || '').trim()
  const posCustomerId = body.customerId ? String(body.customerId) : null
  const posCustomerPhone = body.customerPhone ? String(body.customerPhone) : null
  const billDiscountPercent = Math.max(0, Number(body.billDiscountPercent || 0))
  const hasGiftOrVoucherInCart = Boolean(body.hasGiftOrVoucherInCart)

  if (!sessionId) {
    return res.json(400, { success: false, errorCode: 'MISSING_SESSION', error: 'POS checkout session ID required.' })
  }

  const parsedTarget = extractLookupTarget(qrInput)
  if (!parsedTarget.ok) {
    try {
      const sql = getSql()
      if (parsedTarget.suspectedRewardId && parsedTarget.suspectedTamper) {
        await sql`
          UPDATE reward_coupons
          SET suspicious_attempts = suspicious_attempts + 1
          WHERE id = ${parsedTarget.suspectedRewardId};
        `
      }
      await sql`
        INSERT INTO reward_audit_logs (
          id, event_type, severity, reward_id, actor_type, actor_id, actor_name, ip_hash, details
        ) VALUES (
          ${generateId('aud')},
          ${parsedTarget.suspectedTamper ? 'QR_TAMPER_DETECTED' : 'QR_SCAN_REJECTED'},
          ${parsedTarget.suspectedTamper ? 'critical' : 'warning'},
          ${parsedTarget.suspectedRewardId || null},
          ${staff.isAdmin ? 'admin' : 'cashier'},
          ${staff.id},
          ${staff.name},
          ${hashIp(req.ip)},
          ${JSON.stringify({ errorCode: parsedTarget.errorCode, error: parsedTarget.errorMessage })}
        );
      `
    } catch {
      // ignore audit failure
    }
    return res.json(400, {
      success: false,
      errorCode: parsedTarget.errorCode,
      error: parsedTarget.errorMessage,
    })
  }

  try {
    const ipH = hashIp(req.ip)
    const outcome = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      await expireStaleReservationsTx(q)

      const couponQuery =
        parsedTarget.mode === 'dynamic_qr'
          ? `SELECT * FROM reward_coupons WHERE id = $1 FOR UPDATE;`
          : `SELECT * FROM reward_coupons WHERE reward_code = $1 FOR UPDATE;`
      const couponParam = parsedTarget.mode === 'dynamic_qr' ? parsedTarget.rewardId : parsedTarget.rewardCode
      const couponRes = await q(couponQuery, [couponParam])
      const couponRow = couponRes.rows[0]

      if (!couponRow) {
        await writeAuditLog(q, {
          eventType: 'SCAN_UNKNOWN_REWARD',
          severity: 'warning',
          actorType: staff.isAdmin ? 'admin' : 'cashier',
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: { mode: parsedTarget.mode, target: couponParam },
        })
        return {
          status: 404,
          body: {
            success: false,
            errorCode: 'INVALID_QR_TOKEN',
            error: 'Reward record not found.',
          },
        }
      }

      const campRes = await q(`SELECT * FROM reward_campaigns WHERE id = $1 LIMIT 1;`, [couponRow.campaign_id])
      const campRow = campRes.rows[0]

      const activeResQuery = await q(
        `SELECT * FROM reward_reservations WHERE reward_id = $1 AND status = 'active' LIMIT 1 FOR UPDATE;`,
        [couponRow.id]
      )
      const existingReservation = activeResQuery.rows[0]

      const cartItems = await buildAuthoritativeCartItems(q, body.cartItems || [])
      const evalResult = evaluateRewardEligibility({
        campaign: parseCampaignRow(campRow),
        coupon: parseCouponRow(couponRow),
        cartItems,
        billDiscountPercent,
        hasGiftOrVoucherInCart,
        posCustomerId,
        posCustomerPhone,
        activeSessionId: sessionId,
        existingReservationSessionId: existingReservation?.session_id || null,
      })

      if (!evalResult.eligible) {
        const isSecurityEvent =
          evalResult.errorCode === 'REWARD_ALREADY_REDEEMED' ||
          evalResult.errorCode === 'REWARD_REVOKED' ||
          evalResult.errorCode === 'CUSTOMER_MISMATCH' ||
          evalResult.errorCode === 'REWARD_RESERVED'

        if (isSecurityEvent) {
          await q(`UPDATE reward_coupons SET suspicious_attempts = suspicious_attempts + 1 WHERE id = $1;`, [
            couponRow.id,
          ])
        }

        await writeAuditLog(q, {
          eventType: 'REWARD_VALIDATION_FAILED',
          severity: isSecurityEvent ? 'warning' : 'info',
          rewardId: couponRow.id,
          campaignId: campRow.id,
          actorType: staff.isAdmin ? 'admin' : 'cashier',
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: {
            errorCode: evalResult.errorCode,
            error: evalResult.errorMessage,
            mode: parsedTarget.mode,
            posCustomerPhone: maskPhone(posCustomerPhone),
          },
        })

        return {
          status: 400,
          body: {
            success: false,
            errorCode: evalResult.errorCode,
            error: evalResult.errorMessage,
          },
        }
      }

      // Release any previous active reservation held by this session on other rewards
      const prevSessionRes = await q(
        `UPDATE reward_reservations
         SET status = 'released',
             released_at = CURRENT_TIMESTAMP,
             release_reason = 'Replaced by another scanned reward in checkout'
         WHERE session_id = $1 AND status = 'active' AND reward_id <> $2
         RETURNING reward_id;`,
        [sessionId, couponRow.id]
      )
      if (prevSessionRes.rows.length > 0) {
        const prevIds = prevSessionRes.rows.map((r) => r.reward_id)
        await q(
          `UPDATE reward_coupons
           SET status = 'available', reserved_at = NULL, updated_at = CURRENT_TIMESTAMP
           WHERE id = ANY($1::varchar[]) AND status = 'reserved';`,
          [prevIds]
        )
      }

      let reservationId = existingReservation?.id
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

      if (existingReservation && existingReservation.session_id === sessionId) {
        await q(
          `UPDATE reward_reservations
           SET reserved_discount_paise = $1,
               cart_subtotal_paise = $2,
               expires_at = $3,
               customer_id = $4
           WHERE id = $5;`,
          [
            evalResult.discountAppliedPaise,
            evalResult.cartSubtotalPaise,
            expiresAt.toISOString(),
            posCustomerId,
            reservationId,
          ]
        )
      } else {
        reservationId = generateId('rsv')
        await q(
          `INSERT INTO reward_reservations (
             id, reward_id, session_id, terminal_id, cashier_id, cashier_name,
             customer_id, status, reserved_discount_paise, cart_subtotal_paise, expires_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8,$9,$10);`,
          [
            reservationId,
            couponRow.id,
            sessionId,
            terminalId,
            staff.id,
            staff.name,
            posCustomerId,
            evalResult.discountAppliedPaise,
            evalResult.cartSubtotalPaise,
            expiresAt.toISOString(),
          ]
        )
        await q(
          `UPDATE reward_coupons
           SET status = 'reserved', reserved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1;`,
          [couponRow.id]
        )
      }

      await writeAuditLog(q, {
        eventType: 'REWARD_RESERVED',
        severity: 'info',
        rewardId: couponRow.id,
        campaignId: campRow.id,
        actorType: staff.isAdmin ? 'admin' : 'cashier',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: {
          reservationId,
          mode: parsedTarget.mode,
          discountAppliedPaise: evalResult.discountAppliedPaise,
        },
      })

      return {
        status: 200,
        body: {
          success: true,
          reservation: {
            reservationId,
            sessionId,
            rewardId: couponRow.id,
            rewardCode: couponRow.reward_code,
            campaignId: campRow.id,
            campaignName: campRow.name,
            discountType: couponRow.discount_type,
            discountValue: Number(couponRow.discount_value),
            discountLabel: formatDiscountLabel(couponRow.discount_type, Number(couponRow.discount_value)),
            allowStacking: Boolean(campRow.allow_stacking),
            discountAppliedPaise: evalResult.discountAppliedPaise,
            discountAppliedRupees: Number((evalResult.discountAppliedPaise / 100).toFixed(2)),
            eligibleSubtotalRupees: Number((evalResult.eligibleSubtotalPaise / 100).toFixed(2)),
            holderName: couponRow.holder_name,
            holderPhoneMasked: couponRow.holder_phone_masked || maskPhone(couponRow.holder_phone_normalized),
            instagramUsername: couponRow.instagram_username || '',
            tokenMode: parsedTarget.mode,
            expiresAt: expiresAt.toISOString(),
          },
        },
      }
    })

    return res.json(outcome.status, outcome.body)
  } catch (err: any) {
    // Handle DB unique active reservation constraint cleanly if two cashiers raced within ms
    if (String(err?.code) === '23505') {
      return res.json(409, {
        success: false,
        errorCode: 'REWARD_RESERVED',
        error: 'This reward was just reserved at another billing counter.',
      })
    }
    return res.json(500, { success: false, error: err?.message || 'Failed to validate & reserve reward' })
  }
}

export async function handlePosRevalidateReward(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const body = req.body || {}
  const reservationId = String(body.reservationId || '').trim()
  const sessionId = String(body.sessionId || '').trim()
  if (!reservationId || !sessionId) {
    return res.json(400, { success: false, error: 'reservationId and sessionId are required.' })
  }

  try {
    const result = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      await expireStaleReservationsTx(q)

      const resvRes = await q(
        `SELECT * FROM reward_reservations WHERE id = $1 AND session_id = $2 FOR UPDATE;`,
        [reservationId, sessionId]
      )
      const resv = resvRes.rows[0]
      if (!resv || resv.status !== 'active') {
        return {
          status: 200,
          body: {
            success: true,
            eligible: false,
            reservationExpired: true,
            errorCode: 'RESERVATION_INACTIVE',
            error: 'Reward reservation expired or was released. Please re-scan the customer QR.',
            discountAppliedRupees: 0,
          },
        }
      }

      const couponRes = await q(`SELECT * FROM reward_coupons WHERE id = $1 FOR UPDATE;`, [resv.reward_id])
      const couponRow = couponRes.rows[0]
      const campRes = await q(`SELECT * FROM reward_campaigns WHERE id = $1 LIMIT 1;`, [couponRow.campaign_id])
      const campRow = campRes.rows[0]

      const cartItems = await buildAuthoritativeCartItems(q, body.cartItems || [])
      const evalResult = evaluateRewardEligibility({
        campaign: parseCampaignRow(campRow),
        coupon: parseCouponRow(couponRow),
        cartItems,
        billDiscountPercent: Math.max(0, Number(body.billDiscountPercent || 0)),
        hasGiftOrVoucherInCart: Boolean(body.hasGiftOrVoucherInCart),
        posCustomerId: body.customerId ? String(body.customerId) : null,
        posCustomerPhone: body.customerPhone ? String(body.customerPhone) : null,
        activeSessionId: sessionId,
        existingReservationSessionId: resv.session_id,
      })

      const newExpiry = new Date(Date.now() + 10 * 60 * 1000)
      await q(
        `UPDATE reward_reservations
         SET reserved_discount_paise = $1,
             cart_subtotal_paise = $2,
             expires_at = $3
         WHERE id = $4;`,
        [evalResult.discountAppliedPaise, evalResult.cartSubtotalPaise, newExpiry.toISOString(), reservationId]
      )

      return {
        status: 200,
        body: {
          success: true,
          eligible: evalResult.eligible,
          errorCode: evalResult.errorCode || null,
          error: evalResult.errorMessage || null,
          discountAppliedPaise: evalResult.discountAppliedPaise,
          discountAppliedRupees: Number((evalResult.discountAppliedPaise / 100).toFixed(2)),
          eligibleSubtotalRupees: Number((evalResult.eligibleSubtotalPaise / 100).toFixed(2)),
          expiresAt: newExpiry.toISOString(),
        },
      }
    })

    return res.json(result.status, result.body)
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Revalidation failed' })
  }
}

export async function handlePosReleaseReward(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const reservationId = String(req.body?.reservationId || '').trim()
  const sessionId = String(req.body?.sessionId || '').trim()
  const reason = String(req.body?.reason || 'Released from POS checkout').slice(0, 200)

  if (!reservationId && !sessionId) {
    return res.json(400, { success: false, error: 'reservationId or sessionId required.' })
  }

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const released = reservationId
        ? await q(
            `UPDATE reward_reservations
             SET status = 'released', released_at = CURRENT_TIMESTAMP, release_reason = $1
             WHERE id = $2 AND status = 'active'
             RETURNING reward_id, id;`,
            [reason, reservationId]
          )
        : await q(
            `UPDATE reward_reservations
             SET status = 'released', released_at = CURRENT_TIMESTAMP, release_reason = $1
             WHERE session_id = $2 AND status = 'active'
             RETURNING reward_id, id;`,
            [reason, sessionId]
          )

      for (const row of released.rows) {
        await q(
          `UPDATE reward_coupons
           SET status = CASE WHEN claimed_at IS NOT NULL THEN 'available' ELSE 'issued' END,
               reserved_at = NULL,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND status = 'reserved';`,
          [row.reward_id]
        )
        await writeAuditLog(q, {
          eventType: 'REWARD_RESERVATION_RELEASED',
          severity: 'info',
          rewardId: row.reward_id,
          actorType: staff.isAdmin ? 'admin' : 'cashier',
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: { reservationId: row.id, reason },
        })
      }
    })

    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Release failed' })
  }
}

export async function handlePosRedeemAndCheckout(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const body = req.body || {}
  const idempotencyKey = String(body.idempotencyKey || '').trim()
  const reservationId = String(body.reservationId || '').trim()
  const sessionId = String(body.sessionId || '').trim()
  const dmVerifiedByCashier = Boolean(body.dmVerifiedByCashier)
  const sale = body.sale || {}

  if (!idempotencyKey || !reservationId || !sessionId || !sale.invoiceNo) {
    return res.json(400, {
      success: false,
      errorCode: 'INVALID_REQUEST',
      error: 'idempotencyKey, reservationId, sessionId, and sale details are required.',
    })
  }

  try {
    const ipH = hashIp(req.ip)
    const result = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)

      // 1. Idempotency protection: if exact transaction already succeeded, return it
      const existingRedeem = await q(
        `SELECT rr.*, rc.reward_code, camp.name as campaign_name
         FROM reward_redemptions rr
         JOIN reward_coupons rc ON rc.id = rr.reward_id
         JOIN reward_campaigns camp ON camp.id = rr.campaign_id
         WHERE rr.idempotency_key = $1 LIMIT 1;`,
        [idempotencyKey]
      )
      if (existingRedeem.rows[0]) {
        const prev = existingRedeem.rows[0]
        return {
          status: 200,
          body: {
            success: true,
            idempotentReplay: true,
            redemption: {
              id: prev.id,
              rewardCode: prev.reward_code,
              campaignName: prev.campaign_name,
              invoiceNo: prev.invoice_no,
              discountAppliedRupees: Number((Number(prev.discount_applied_paise) / 100).toFixed(2)),
              finalTotalRupees: Number((Number(prev.bill_final_total_paise) / 100).toFixed(2)),
              redeemedAt: prev.redeemed_at,
            },
          },
        }
      }

      // 2. Lock reservation & coupon atomically
      const resvRes = await q(
        `SELECT * FROM reward_reservations WHERE id = $1 FOR UPDATE;`,
        [reservationId]
      )
      const resv = resvRes.rows[0]
      if (!resv || resv.status !== 'active' || resv.session_id !== sessionId) {
        return {
          status: 409,
          body: {
            success: false,
            errorCode: 'RESERVATION_INVALID',
            error: 'Reward checkout reservation is no longer active or expired. Re-scan reward QR before completing payment.',
          },
        }
      }
      if (new Date(resv.expires_at).getTime() < Date.now()) {
        await q(
          `UPDATE reward_reservations SET status = 'expired', released_at = CURRENT_TIMESTAMP WHERE id = $1;`,
          [resv.id]
        )
        await q(
          `UPDATE reward_coupons SET status = 'available', reserved_at = NULL WHERE id = $1 AND status = 'reserved';`,
          [resv.reward_id]
        )
        return {
          status: 409,
          body: {
            success: false,
            errorCode: 'RESERVATION_EXPIRED',
            error: 'Checkout reservation expired after 10 minutes. Please re-scan the customer dynamic QR.',
          },
        }
      }

      const couponRes = await q(`SELECT * FROM reward_coupons WHERE id = $1 FOR UPDATE;`, [resv.reward_id])
      const couponRow = couponRes.rows[0]
      const campRes = await q(`SELECT * FROM reward_campaigns WHERE id = $1 LIMIT 1;`, [couponRow.campaign_id])
      const campRow = campRes.rows[0]

      // 3. Re-compute all authoritative cart numbers and eligibility on the backend
      const rawItems = Array.isArray(sale.items) ? sale.items : []
      const cartItems = await buildAuthoritativeCartItems(q, rawItems)
      const billDiscountPercent = Math.max(0, Number(sale.billDiscountPercent || 0))
      const voucherDiscountRupees = Math.max(0, Number(sale.voucherDiscountAmount || 0))
      const hasGiftOrVoucherInCart = Boolean(sale.claimedGift || voucherDiscountRupees > 0)

      const evalResult = evaluateRewardEligibility({
        campaign: parseCampaignRow(campRow),
        coupon: parseCouponRow(couponRow),
        cartItems,
        billDiscountPercent,
        hasGiftOrVoucherInCart,
        posCustomerId: sale.customerId ? String(sale.customerId) : null,
        posCustomerPhone: sale.customerPhone ? String(sale.customerPhone) : null,
        activeSessionId: sessionId,
        existingReservationSessionId: resv.session_id,
      })

      if (!evalResult.eligible) {
        await writeAuditLog(q, {
          eventType: 'REDEEM_COMMIT_REJECTED',
          severity: 'warning',
          rewardId: couponRow.id,
          campaignId: campRow.id,
          actorType: staff.isAdmin ? 'admin' : 'cashier',
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: { errorCode: evalResult.errorCode, error: evalResult.errorMessage, invoiceNo: sale.invoiceNo },
        })
        return {
          status: 400,
          body: {
            success: false,
            errorCode: evalResult.errorCode,
            error: evalResult.errorMessage,
          },
        }
      }

      // Compute exact bill totals in paise to prevent frontend tampering
      const subtotalPaise = cartItems.reduce((sum, i) => sum + i.unitPricePaise * i.qty, 0)
      const itemDiscountPaise = cartItems.reduce((sum, i) => sum + i.itemDiscountPaise * i.qty, 0)
      const voucherDiscountPaise = Math.round(voucherDiscountRupees * 100)
      const netBeforeBillDiscountPaise = Math.max(0, subtotalPaise - itemDiscountPaise - voucherDiscountPaise)
      const billDiscountPaise = Math.round((netBeforeBillDiscountPaise * billDiscountPercent) / 100)
      const taxablePaise = Math.max(0, netBeforeBillDiscountPaise - billDiscountPaise)
      const taxPaise = cartItems.reduce((acc, item) => {
        const itemNetPaise = Math.max(0, (item.unitPricePaise - item.itemDiscountPaise) * item.qty)
        return acc + Math.round((itemNetPaise * item.gstPercent) / 100)
      }, 0)
      const preRewardGrandTotalPaise = taxablePaise + taxPaise
      const discountAppliedPaise = Math.min(evalResult.discountAppliedPaise, preRewardGrandTotalPaise)
      const rawFinalTotalPaise = Math.max(0, preRewardGrandTotalPaise - discountAppliedPaise)
      const finalTotalPaise = sale.roundingEnabled === false ? rawFinalTotalPaise : Math.round(rawFinalTotalPaise / 100) * 100

      const subtotalRupees = Number((subtotalPaise / 100).toFixed(2))
      const itemDiscountRupees = Number((itemDiscountPaise / 100).toFixed(2))
      const billDiscountRupees = Number((billDiscountPaise / 100).toFixed(2))
      const rewardDiscountRupees = Number((discountAppliedPaise / 100).toFixed(2))
      const taxRupees = Number((taxPaise / 100).toFixed(2))
      const grandTotalRupees = Number((finalTotalPaise / 100).toFixed(2))
      const totalSavingsRupees = Number(
        (itemDiscountRupees + billDiscountRupees + voucherDiscountRupees + rewardDiscountRupees).toFixed(2)
      )

      const saleId = String(sale.id || generateId('sale'))
      const saleDate = String(sale.date || new Date().toISOString())

      // 4. Insert Sale atomically in the same transaction
      await q(
        `INSERT INTO sales (
           id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
           subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
           split_details, cashier_name, status, return_status, is_paid, paid_at,
           customer_visits_count, customer_loyalty_points, claimed_gift, total_savings,
           reward_discount, reward_code, campaign_id, idempotency_key, notes, items
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Completed','None',TRUE,$16,
           $17,$18,$19,$20,$21,$22,$23,$24,$25,$26::jsonb
         );`,
        [
          saleId,
          sale.invoiceNo,
          sale.billingMode || 'GST',
          saleDate,
          sale.customerId || null,
          sale.customerName || 'Walk-in Customer',
          sale.customerPhone || null,
          subtotalRupees,
          itemDiscountRupees,
          billDiscountRupees,
          taxRupees,
          grandTotalRupees,
          sale.paymentMethod || 'Cash',
          sale.splitDetails ? JSON.stringify(sale.splitDetails) : null,
          staff.name,
          sale.paidAt || saleDate,
          Number(sale.customerVisitsCount || 1),
          Number(sale.customerLoyaltyPoints || 0),
          sale.claimedGift || null,
          totalSavingsRupees,
          rewardDiscountRupees,
          couponRow.reward_code,
          campRow.id,
          idempotencyKey,
          sale.notes || null,
          JSON.stringify(rawItems),
        ]
      )

      // 5. Deduct inventory and record stock movements in PostgreSQL
      for (const item of rawItems) {
        const pid = String(item.productId || '')
        if (!pid || pid.startsWith('gift-')) continue
        const qty = Math.max(1, Math.floor(Number(item.qty || 1)))
        const variantId = item.variantId ? String(item.variantId) : null

        const prodRes = await q(`SELECT current_stock, name FROM products WHERE id = $1 LIMIT 1;`, [pid])
        if (prodRes.rows[0]) {
          const prevStock = Number(prodRes.rows[0].current_stock || 0)
          const newStock = Math.max(0, prevStock - qty)
          await q(
            `UPDATE products SET current_stock = GREATEST(0, current_stock - $1), updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
            [qty, pid]
          )
          if (variantId) {
            await q(
              `UPDATE product_variants SET current_stock = GREATEST(0, current_stock - $1), updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
              [qty, variantId]
            )
          }
          await q(
            `INSERT INTO stock_movements (
               id, product_id, product_name, variant_size, movement_type,
               quantity, previous_stock, new_stock, reference, reason, staff_name, timestamp
             ) VALUES ($1,$2,$3,$4,'SALE',$5,$6,$7,$8,$9,$10,$11)
             ON CONFLICT (id) DO NOTHING;`,
            [
              generateId('sm'),
              pid,
              String(item.productName || prodRes.rows[0].name),
              item.size || null,
              -qty,
              prevStock,
              newStock,
              sale.invoiceNo,
              `Sale with ALAN Reward ${couponRow.reward_code}`,
              staff.name,
              new Date().toLocaleString('en-IN'),
            ]
          )
        }
      }

      // 6. Update customer stats if registered customer attached
      if (sale.customerId) {
        await q(
          `UPDATE customers
           SET total_spent = total_spent + $1,
               total_visits = total_visits + 1,
               loyalty_points = CASE WHEN $2 THEN 0 ELSE loyalty_points + $3 END,
               last_visit = 'Today',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4;`,
          [grandTotalRupees, Boolean(sale.claimedGift), Math.floor(grandTotalRupees / 50), sale.customerId]
        )
      }

      // 7. Create immutable single-use redemption & close reservation & mark coupon redeemed
      const redemptionId = generateId('rdm')
      await q(
        `INSERT INTO reward_redemptions (
           id, reward_id, campaign_id, reservation_id, sale_id, invoice_no,
           customer_id, customer_name, customer_phone_masked,
           cashier_id, cashier_name,
           bill_subtotal_paise, discount_applied_paise, bill_final_total_paise,
           dm_verified_by_cashier, idempotency_key
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16);`,
        [
          redemptionId,
          couponRow.id,
          campRow.id,
          resv.id,
          saleId,
          sale.invoiceNo,
          sale.customerId || couponRow.customer_id || null,
          String(sale.customerName || couponRow.holder_name || 'Walk-in Customer'),
          couponRow.holder_phone_masked || maskPhone(sale.customerPhone),
          staff.id,
          staff.name,
          subtotalPaise,
          discountAppliedPaise,
          finalTotalPaise,
          dmVerifiedByCashier,
          idempotencyKey,
        ]
      )

      await q(
        `UPDATE reward_reservations
         SET status = 'committed', committed_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [resv.id]
      )

      await q(
        `UPDATE reward_coupons
         SET status = 'redeemed',
             redeemed_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [couponRow.id]
      )

      await writeAuditLog(q, {
        eventType: 'REWARD_REDEEMED',
        severity: 'info',
        rewardId: couponRow.id,
        campaignId: campRow.id,
        actorType: staff.isAdmin ? 'admin' : 'cashier',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: {
          redemptionId,
          saleId,
          invoiceNo: sale.invoiceNo,
          rewardCode: couponRow.reward_code,
          discountAppliedRupees: rewardDiscountRupees,
          grandTotalRupees,
          dmVerifiedByCashier,
        },
      })

      return {
        status: 200,
        body: {
          success: true,
          redemption: {
            id: redemptionId,
            saleId,
            invoiceNo: sale.invoiceNo,
            rewardId: couponRow.id,
            rewardCode: couponRow.reward_code,
            campaignId: campRow.id,
            campaignName: campRow.name,
            discountType: couponRow.discount_type,
            discountValue: Number(couponRow.discount_value),
            discountLabel: formatDiscountLabel(couponRow.discount_type, Number(couponRow.discount_value)),
            discountAppliedRupees: rewardDiscountRupees,
            grandTotalRupees,
            subtotalRupees,
            taxRupees,
            billDiscountRupees,
            totalSavingsRupees,
            redeemedAt: new Date().toISOString(),
          },
        },
      }
    })

    return res.json(result.status, result.body)
  } catch (err: any) {
    if (String(err?.code) === '23505') {
      return res.json(409, {
        success: false,
        errorCode: 'REWARD_ALREADY_REDEEMED',
        error: 'Duplicate redemption blocked at database level.',
      })
    }
    return res.json(500, { success: false, error: err?.message || 'Atomic checkout redemption failed' })
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 3. MANAGEMENT & ANALYTICS ENDPOINTS (ADMIN + STAFF)
 * ────────────────────────────────────────────────────────────────────────── */

export async function handleGetDashboardAndAnalytics(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const campaignId = String(req.query.campaignId || '').trim()
  const fromDate = String(req.query.fromDate || '').trim()
  const toDate = String(req.query.toDate || '').trim()

  try {
    const sql = getSql()

    // Mark expired coupons automatically for clean live DB counts
    await sql`
      UPDATE reward_coupons
      SET status = 'expired', updated_at = CURRENT_TIMESTAMP
      WHERE status IN ('issued', 'claimed', 'available')
        AND (
          redeem_expires_at < CURRENT_TIMESTAMP
          OR (status = 'issued' AND claimed_at IS NULL AND claim_expires_at < CURRENT_TIMESTAMP)
        );
    `

    const [campaignsRows, couponsRows, redemptionsRows, alertsRows] = await Promise.all([
      sql`SELECT * FROM reward_campaigns ORDER BY created_at DESC;`,
      sql`
        SELECT id, campaign_id, status, claimed_at, issued_at, redeemed_at, revoked_at, suspicious_attempts
        FROM reward_coupons;
      `,
      sql`
        SELECT
          rr.*,
          rc.reward_code,
          camp.name as campaign_name,
          camp.influencer_name,
          camp.campaign_type
        FROM reward_redemptions rr
        JOIN reward_coupons rc ON rc.id = rr.reward_id
        JOIN reward_campaigns camp ON camp.id = rr.campaign_id
        ORDER BY rr.redeemed_at DESC;
      `,
      sql`
        SELECT id, event_type, severity, campaign_id, reward_id, created_at
        FROM reward_audit_logs
        WHERE severity IN ('warning', 'critical')
          AND created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days';
      `,
    ])

    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null
    const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null

    const filterByCampaignAndDate = (cId: string, dt: string | Date) => {
      if (campaignId && cId !== campaignId) return false
      const ms = new Date(dt).getTime()
      if (fromMs && ms < fromMs) return false
      if (toMs && ms > toMs) return false
      return true
    }

    const filteredCoupons = couponsRows.filter((r) => filterByCampaignAndDate(r.campaign_id, r.issued_at))
    const filteredRedemptions = redemptionsRows.filter((r) =>
      filterByCampaignAndDate(r.campaign_id, r.redeemed_at)
    )
    const filteredAlerts = alertsRows.filter(
      (a) => (!campaignId || a.campaign_id === campaignId) && (!fromMs || new Date(a.created_at).getTime() >= fromMs)
    )

    const totalCampaigns = campaignId
      ? campaignsRows.filter((c) => c.id === campaignId).length
      : campaignsRows.length
    const totalRewardsGenerated = filteredCoupons.length
    const claimedRewards = filteredCoupons.filter((c) => Boolean(c.claimed_at)).length
    const unclaimedRewards = filteredCoupons.filter((c) => !c.claimed_at && c.status === 'issued').length
    const availableRewards = filteredCoupons.filter(
      (c) => c.status === 'available' || c.status === 'claimed' || c.status === 'reserved'
    ).length
    const redeemedRewards = filteredCoupons.filter((c) => c.status === 'redeemed').length
    const expiredRewards = filteredCoupons.filter((c) => c.status === 'expired').length
    const revokedRewards = filteredCoupons.filter((c) => c.status === 'revoked').length

    const totalDiscountsPaise = filteredRedemptions.reduce(
      (sum, r) => sum + Number(r.discount_applied_paise || 0),
      0
    )
    const revenuePaise = filteredRedemptions.reduce((sum, r) => sum + Number(r.bill_final_total_paise || 0), 0)

    const conversionRate =
      totalRewardsGenerated > 0 ? Number(((redeemedRewards / totalRewardsGenerated) * 100).toFixed(1)) : 0
    const expiredRate =
      totalRewardsGenerated > 0 ? Number(((expiredRewards / totalRewardsGenerated) * 100).toFixed(1)) : 0
    const avgBillRupees =
      filteredRedemptions.length > 0
        ? Number((revenuePaise / 100 / filteredRedemptions.length).toFixed(2))
        : 0

    // Campaign breakdown
    const campaignPerformance = campaignsRows
      .filter((c) => !campaignId || c.id === campaignId)
      .map((camp) => {
        const cCoupons = filteredCoupons.filter((r) => r.campaign_id === camp.id)
        const cRedeems = filteredRedemptions.filter((r) => r.campaign_id === camp.id)
        const cRevPaise = cRedeems.reduce((s, r) => s + Number(r.bill_final_total_paise || 0), 0)
        const cDiscPaise = cRedeems.reduce((s, r) => s + Number(r.discount_applied_paise || 0), 0)
        return {
          campaignId: camp.id,
          code: camp.code,
          name: camp.name,
          campaignType: camp.campaign_type,
          influencerName: camp.influencer_name || 'Direct / ALAN',
          status: camp.status,
          issuedCount: cCoupons.length,
          claimedCount: cCoupons.filter((r) => Boolean(r.claimed_at)).length,
          redeemedCount: cRedeems.length,
          expiredCount: cCoupons.filter((r) => r.status === 'expired').length,
          revokedCount: cCoupons.filter((r) => r.status === 'revoked').length,
          conversionRate:
            cCoupons.length > 0 ? Number(((cRedeems.length / cCoupons.length) * 100).toFixed(1)) : 0,
          revenueRupees: Number((cRevPaise / 100).toFixed(2)),
          discountRupees: Number((cDiscPaise / 100).toFixed(2)),
        }
      })

    // Influencer breakdown
    const infMap = new Map<
      string,
      {
        influencerName: string
        campaigns: number
        issued: number
        redeemed: number
        revenuePaise: number
        discountPaise: number
      }
    >()
    for (const row of campaignPerformance) {
      const key = row.influencerName
      const cur = infMap.get(key) || {
        influencerName: key,
        campaigns: 0,
        issued: 0,
        redeemed: 0,
        revenuePaise: 0,
        discountPaise: 0,
      }
      cur.campaigns += 1
      cur.issued += row.issuedCount
      cur.redeemed += row.redeemedCount
      cur.revenuePaise += Math.round(row.revenueRupees * 100)
      cur.discountPaise += Math.round(row.discountRupees * 100)
      infMap.set(key, cur)
    }

    const influencerPerformance = Array.from(infMap.values())
      .map((inf) => ({
        influencerName: inf.influencerName,
        campaigns: inf.campaigns,
        issued: inf.issued,
        redeemed: inf.redeemed,
        conversionRate: inf.issued > 0 ? Number(((inf.redeemed / inf.issued) * 100).toFixed(1)) : 0,
        revenueRupees: Number((inf.revenuePaise / 100).toFixed(2)),
        discountRupees: Number((inf.discountPaise / 100).toFixed(2)),
      }))
      .sort((a, b) => b.revenueRupees - a.revenueRupees)

    return res.json(200, {
      success: true,
      kpis: {
        totalCampaigns,
        activeCampaigns: campaignsRows.filter((c) => c.status === 'active').length,
        totalRewardsGenerated,
        claimedRewards,
        unclaimedRewards,
        availableRewards,
        redeemedRewards,
        expiredRewards,
        revokedRewards,
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
        revenueGeneratedRupees: Number((revenuePaise / 100).toFixed(2)),
        redemptionConversionRate: conversionRate,
        expiredRewardRate: expiredRate,
        averageBillValueRupees: avgBillRupees,
        rejectedOrSuspiciousAttempts: filteredAlerts.length,
        uniqueCustomersParticipated: new Set(
          filteredRedemptions.map((r) => r.customer_id || r.customer_name)
        ).size,
      },
      campaignPerformance,
      influencerPerformance,
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to compute analytics' })
  }
}

export async function handleListCampaigns(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        c.*,
        COALESCE((SELECT COUNT(*) FROM reward_coupons rc WHERE rc.campaign_id = c.id), 0)::int as total_coupons,
        COALESCE((SELECT COUNT(*) FROM reward_coupons rc WHERE rc.campaign_id = c.id AND rc.claimed_at IS NOT NULL), 0)::int as claimed_count,
        COALESCE((SELECT COUNT(*) FROM reward_coupons rc WHERE rc.campaign_id = c.id AND rc.status = 'redeemed'), 0)::int as redeemed_count
      FROM reward_campaigns c
      ORDER BY c.created_at DESC;
    `
    return res.json(200, {
      success: true,
      campaigns: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description || '',
        campaignType: r.campaign_type,
        bannerUrl: r.banner_url || '',
        instagramReelUrl: r.instagram_reel_url || '',
        influencerName: r.influencer_name || '',
        discountType: r.discount_type,
        discountValue: Number(r.discount_value),
        discountLabel: formatDiscountLabel(r.discount_type, Number(r.discount_value)),
        maxDiscountRupees: r.max_discount_paise !== null ? Number(r.max_discount_paise) / 100 : null,
        minPurchaseRupees: Number(r.min_purchase_paise || 0) / 100,
        maxRewards: Number(r.max_rewards),
        issuedCount: Number(r.issued_count),
        totalCoupons: Number(r.total_coupons),
        claimedCount: Number(r.claimed_count),
        redeemedCount: Number(r.redeemed_count),
        redemptionLimitPerReward: Number(r.redemption_limit_per_reward || 1),
        transferable: Boolean(r.transferable),
        allowStacking: Boolean(r.allow_stacking),
        redemptionChannel: r.redemption_channel,
        eligibleCategoryIds: Array.isArray(r.eligible_category_ids) ? r.eligible_category_ids : [],
        eligibleProductIds: Array.isArray(r.eligible_product_ids) ? r.eligible_product_ids : [],
        defaultRewardValidityDays: Number(r.default_reward_validity_days || 7),
        termsAndConditions: r.terms_and_conditions || '',
        publicCampaignSlug: r.public_campaign_slug || '',
        status: r.status,
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        createdAt: r.created_at,
      })),
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load campaigns' })
  }
}

export async function handleCreateCampaign(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const name = String(b.name || '').trim()
  if (!name) {
    return res.json(400, { success: false, error: 'Campaign name is required.' })
  }

  const discountType: 'percentage' | 'fixed' = b.discountType === 'fixed' ? 'fixed' : 'percentage'
  // Expect UI inputs in human units (percentage e.g. 10 -> 1000 bps; fixed rupees e.g. 500 -> 50000 paise)
  const rawVal = Number(b.discountValue ?? 10)
  const discountValue =
    discountType === 'percentage'
      ? Math.min(10000, Math.max(1, Math.round(rawVal * 100)))
      : Math.max(100, Math.round(rawVal * 100))

  const maxDiscountPaise =
    b.maxDiscountRupees !== null && b.maxDiscountRupees !== undefined && b.maxDiscountRupees !== ''
      ? Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100))
      : null
  const minPurchasePaise = Math.max(0, Math.round(Number(b.minPurchaseRupees || 0) * 100))
  const maxRewards = Math.max(1, Math.floor(Number(b.maxRewards || 100)))
  const validityDays = Math.max(1, Math.floor(Number(b.defaultRewardValidityDays || 7)))

  const startsAt = b.startsAt ? new Date(b.startsAt) : new Date()
  const endsAt = b.endsAt
    ? new Date(b.endsAt)
    : new Date(startsAt.getTime() + Math.max(validityDays, 30) * 24 * 60 * 60 * 1000)

  if (endsAt.getTime() < startsAt.getTime()) {
    return res.json(400, { success: false, error: 'Campaign end date must be after start date.' })
  }

  const id = generateId('cmp')
  const code =
    String(b.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '') || `ALN-${Date.now().toString().slice(-6)}`
  const slug =
    String(b.publicCampaignSlug || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) +
    '-' +
    id.slice(-4)

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      await q(
        `INSERT INTO reward_campaigns (
           id, code, name, description, campaign_type, banner_url, instagram_reel_url,
           influencer_name, discount_type, discount_value, max_discount_paise, min_purchase_paise,
           max_rewards, redemption_limit_per_reward, transferable, allow_stacking,
           redemption_channel, eligible_category_ids, eligible_product_ids,
           default_reward_validity_days, terms_and_conditions, public_campaign_slug,
           status, starts_at, ends_at, created_by
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'in_store',
           $17::jsonb,$18::jsonb,$19,$20,$21,$22,$23,$24,$25
         );`,
        [
          id,
          code,
          name,
          b.description || null,
          b.campaignType || 'instagram_giveaway',
          b.bannerUrl || null,
          b.instagramReelUrl || null,
          b.influencerName || null,
          discountType,
          discountValue,
          maxDiscountPaise,
          minPurchasePaise,
          maxRewards,
          Number(b.redemptionLimitPerReward || 1),
          Boolean(b.transferable),
          Boolean(b.allowStacking),
          JSON.stringify(Array.isArray(b.eligibleCategoryIds) ? b.eligibleCategoryIds : []),
          JSON.stringify(Array.isArray(b.eligibleProductIds) ? b.eligibleProductIds : []),
          validityDays,
          b.termsAndConditions ||
            'Valid for single in-store purchase at ALAN. Non-transferable. Show live dynamic QR at billing.',
          slug,
          b.status || 'active',
          startsAt.toISOString(),
          endsAt.toISOString(),
          staff.id,
        ]
      )

      await writeAuditLog(q, {
        eventType: 'CAMPAIGN_CREATED',
        severity: 'info',
        campaignId: id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { name, code, discountType, discountValue, maxRewards },
      })
    })

    return res.json(201, { success: true, campaignId: id, code })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to create campaign' })
  }
}

export async function handleUpdateCampaign(req: ApiRequest, res: ApiResponse, campaignId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const existing = await q(`SELECT * FROM reward_campaigns WHERE id = $1 LIMIT 1;`, [campaignId])
      if (!existing.rows[0]) {
        throw new Error('Campaign not found')
      }
      const cur = existing.rows[0]

      const discountType = b.discountType ? (b.discountType === 'fixed' ? 'fixed' : 'percentage') : cur.discount_type
      const discountValue =
        b.discountValue !== undefined
          ? discountType === 'percentage'
            ? Math.min(10000, Math.max(1, Math.round(Number(b.discountValue) * 100)))
            : Math.max(100, Math.round(Number(b.discountValue) * 100))
          : Number(cur.discount_value)

      const maxDiscountPaise =
        b.maxDiscountRupees !== undefined
          ? b.maxDiscountRupees === null || b.maxDiscountRupees === ''
            ? null
            : Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100))
          : cur.max_discount_paise

      const minPurchasePaise =
        b.minPurchaseRupees !== undefined
          ? Math.max(0, Math.round(Number(b.minPurchaseRupees) * 100))
          : Number(cur.min_purchase_paise)

      await q(
        `UPDATE reward_campaigns
         SET name = $1,
             description = $2,
             campaign_type = $3,
             banner_url = $4,
             instagram_reel_url = $5,
             influencer_name = $6,
             discount_type = $7,
             discount_value = $8,
             max_discount_paise = $9,
             min_purchase_paise = $10,
             max_rewards = $11,
             transferable = $12,
             allow_stacking = $13,
             eligible_category_ids = $14::jsonb,
             eligible_product_ids = $15::jsonb,
             default_reward_validity_days = $16,
             terms_and_conditions = $17,
             status = $18,
             starts_at = $19,
             ends_at = $20,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $21;`,
        [
          b.name !== undefined ? String(b.name).trim() : cur.name,
          b.description !== undefined ? b.description : cur.description,
          b.campaignType || cur.campaign_type,
          b.bannerUrl !== undefined ? b.bannerUrl : cur.banner_url,
          b.instagramReelUrl !== undefined ? b.instagramReelUrl : cur.instagram_reel_url,
          b.influencerName !== undefined ? b.influencerName : cur.influencer_name,
          discountType,
          discountValue,
          maxDiscountPaise,
          minPurchasePaise,
          b.maxRewards !== undefined ? Math.max(1, Number(b.maxRewards)) : cur.max_rewards,
          b.transferable !== undefined ? Boolean(b.transferable) : cur.transferable,
          b.allowStacking !== undefined ? Boolean(b.allowStacking) : cur.allow_stacking,
          JSON.stringify(
            Array.isArray(b.eligibleCategoryIds) ? b.eligibleCategoryIds : cur.eligible_category_ids || []
          ),
          JSON.stringify(
            Array.isArray(b.eligibleProductIds) ? b.eligibleProductIds : cur.eligible_product_ids || []
          ),
          b.defaultRewardValidityDays !== undefined
            ? Math.max(1, Number(b.defaultRewardValidityDays))
            : cur.default_reward_validity_days,
          b.termsAndConditions !== undefined ? b.termsAndConditions : cur.terms_and_conditions,
          b.status || cur.status,
          b.startsAt ? new Date(b.startsAt).toISOString() : cur.starts_at,
          b.endsAt ? new Date(b.endsAt).toISOString() : cur.ends_at,
          campaignId,
        ]
      )

      await writeAuditLog(q, {
        eventType: 'CAMPAIGN_UPDATED',
        severity: 'info',
        campaignId,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { status: b.status || cur.status, name: b.name || cur.name },
      })
    })

    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Campaign update failed' })
  }
}

export async function handleListRewards(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const campaignId = String(req.query.campaignId || '').trim()
  const statusFilter = String(req.query.status || '').trim()
  const search = String(req.query.search || '').trim().toLowerCase()

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        rc.*,
        camp.name as campaign_name,
        camp.code as campaign_code,
        camp.influencer_name,
        camp.status as campaign_status,
        camp.ends_at as campaign_ends_at,
        rr.invoice_no as redeemed_invoice_no,
        rr.discount_applied_paise as redeemed_discount_paise,
        rr.bill_final_total_paise as redeemed_bill_total_paise,
        rr.dm_verified_by_cashier
      FROM reward_coupons rc
      JOIN reward_campaigns camp ON camp.id = rc.campaign_id
      LEFT JOIN reward_redemptions rr ON rr.reward_id = rc.id
      ORDER BY rc.created_at DESC
      LIMIT 400;
    `

    const mapped = rows
      .filter((r) => {
        if (campaignId && r.campaign_id !== campaignId) return false
        if (statusFilter && r.status !== statusFilter) return false
        if (search) {
          const hay = `${r.reward_code} ${r.holder_name} ${r.holder_phone_normalized || ''} ${r.instagram_username || ''} ${r.campaign_name}`.toLowerCase()
          if (!hay.includes(search)) return false
        }
        return true
      })
      .map((r) => ({
        id: r.id,
        rewardCode: r.reward_code,
        campaignId: r.campaign_id,
        campaignName: r.campaign_name,
        campaignCode: r.campaign_code,
        influencerName: r.influencer_name || '',
        customerId: r.customer_id || null,
        holderName: r.holder_name,
        holderPhoneMasked: r.holder_phone_masked || maskPhone(r.holder_phone_normalized),
        instagramUsername: r.instagram_username || '',
        discountType: r.discount_type,
        discountValue: Number(r.discount_value),
        discountLabel: formatDiscountLabel(r.discount_type, Number(r.discount_value)),
        maxDiscountRupees: r.max_discount_paise !== null ? Number(r.max_discount_paise) / 100 : null,
        minPurchaseRupees: Number(r.min_purchase_paise || 0) / 100,
        status: r.status,
        issuedAt: r.issued_at,
        claimExpiresAt: r.claim_expires_at,
        redeemExpiresAt: r.redeem_expires_at,
        claimedAt: r.claimed_at,
        reservedAt: r.reserved_at,
        redeemedAt: r.redeemed_at,
        revokedAt: r.revoked_at,
        revokeReason: r.revoke_reason || null,
        reissueCount: Number(r.reissue_count || 0),
        suspiciousAttempts: Number(r.suspicious_attempts || 0),
        notes: r.notes || '',
        redeemedInvoiceNo: r.redeemed_invoice_no || null,
        redeemedDiscountRupees:
          r.redeemed_discount_paise !== null && r.redeemed_discount_paise !== undefined
            ? Number(r.redeemed_discount_paise) / 100
            : null,
        redeemedBillTotalRupees:
          r.redeemed_bill_total_paise !== null && r.redeemed_bill_total_paise !== undefined
            ? Number(r.redeemed_bill_total_paise) / 100
            : null,
      }))

    return res.json(200, { success: true, rewards: mapped })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to fetch rewards' })
  }
}

export async function handleGenerateRewards(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const campaignId = String(b.campaignId || '').trim()
  if (!campaignId) {
    return res.json(400, { success: false, error: 'campaignId is required.' })
  }

  const rawHolders: any[] = Array.isArray(b.holders) && b.holders.length > 0 ? b.holders : []
  const bulkCount = rawHolders.length > 0 ? rawHolders.length : Math.min(200, Math.max(1, Math.floor(Number(b.count || 1))))
  const validityDaysOverride = b.validityDays ? Math.max(1, Math.floor(Number(b.validityDays))) : null

  try {
    const ipH = hashIp(req.ip)
    const generated = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const campRes = await q(`SELECT * FROM reward_campaigns WHERE id = $1 FOR UPDATE;`, [campaignId])
      const camp = campRes.rows[0]
      if (!camp) {
        throw new Error('Campaign not found')
      }
      if (camp.issued_count + bulkCount > camp.max_rewards) {
        throw new Error(
          `Cannot issue ${bulkCount} rewards. Campaign limit is ${camp.max_rewards} (${camp.issued_count} already issued).`
        )
      }

      const validityDays = validityDaysOverride || Number(camp.default_reward_validity_days || 7)
      const now = new Date()
      const defaultExpiry = new Date(
        Math.min(
          new Date(camp.ends_at).getTime(),
          now.getTime() + validityDays * 24 * 60 * 60 * 1000
        )
      )
      // Guarantee expiry is at least 1 hour in the future if campaign is still running
      const effectiveExpiry =
        defaultExpiry.getTime() <= now.getTime() ? new Date(now.getTime() + 24 * 60 * 60 * 1000) : defaultExpiry

      const discountLabel = formatDiscountLabel(camp.discount_type, Number(camp.discount_value))
      const createdList: any[] = []

      for (let i = 0; i < bulkCount; i++) {
        const h = rawHolders[i] || {}
        const id = generateId('rwd')
        const rewardCode = generateRewardCode()
        const rawClaimToken = generateSecureClaimToken()
        const tokenHash = hashToken(rawClaimToken)

        let customerId = h.customerId ? String(h.customerId).trim() : null
        let holderName = String(h.holderName || b.defaultHolderName || `ALAN Winner #${camp.issued_count + i + 1}`).trim()
        const rawPhone = String(h.phone || '').trim()
        const phoneNormalized = normalizePhone(rawPhone) || null
        const phoneMasked = phoneNormalized ? maskPhone(phoneNormalized) : null
        const igHandle = normalizeInstagramHandle(h.instagramUsername) || null

        // Auto-register or match customer if phone provided without explicit customerId
        if (!customerId && phoneNormalized) {
          const custRes = await q(`SELECT id, name FROM customers WHERE RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 10) = $1 LIMIT 1;`, [
            phoneNormalized,
          ])
          if (custRes.rows[0]) {
            customerId = custRes.rows[0].id
            if (!h.holderName) holderName = custRes.rows[0].name
          } else if (b.autoCreateCustomer) {
            const newCid = generateId('cust')
            await q(
              `INSERT INTO customers (id, name, phone, total_spent, total_visits, loyalty_points, last_visit)
               VALUES ($1, $2, $3, 0, 0, 0, 'Reward Winner');`,
              [newCid, holderName, rawPhone]
            )
            customerId = newCid
          }
        }

        const claimExpiresAt = b.claimExpiresAt ? new Date(b.claimExpiresAt) : effectiveExpiry
        const redeemExpiresAt = b.redeemExpiresAt ? new Date(b.redeemExpiresAt) : effectiveExpiry

        await q(
          `INSERT INTO reward_coupons (
             id, reward_code, campaign_id, claim_token_hash, customer_id,
             holder_name, holder_phone_normalized, holder_phone_masked, instagram_username,
             discount_type, discount_value, max_discount_paise, min_purchase_paise,
             status, claim_expires_at, redeem_expires_at, issued_by, notes
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'issued',$14,$15,$16,$17);`,
          [
            id,
            rewardCode,
            camp.id,
            tokenHash,
            customerId,
            holderName,
            phoneNormalized,
            phoneMasked,
            igHandle,
            camp.discount_type,
            Number(camp.discount_value),
            camp.max_discount_paise !== null ? Number(camp.max_discount_paise) : null,
            Number(camp.min_purchase_paise || 0),
            claimExpiresAt.toISOString(),
            redeemExpiresAt.toISOString(),
            staff.id,
            h.notes || b.notes || null,
          ]
        )

        const claimUrl = buildPublicClaimUrl(req, rawClaimToken)
        const dmMessage = buildInstagramDmMessage({
          holderName,
          campaignName: camp.name,
          discountLabel,
          claimUrl,
          expiresAt: redeemExpiresAt,
        })

        createdList.push({
          id,
          rewardCode,
          campaignId: camp.id,
          campaignName: camp.name,
          holderName,
          holderPhoneMasked: phoneMasked || 'Not Assigned',
          instagramUsername: igHandle ? `@${igHandle}` : '',
          discountLabel,
          claimExpiresAt: claimExpiresAt.toISOString(),
          redeemExpiresAt: redeemExpiresAt.toISOString(),
          // Returned ONLY once right here; DB stores SHA-256 hash only
          claimUrl,
          dmMessage,
        })
      }

      await q(
        `UPDATE reward_campaigns SET issued_count = issued_count + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2;`,
        [bulkCount, camp.id]
      )

      await writeAuditLog(q, {
        eventType: bulkCount > 1 ? 'REWARDS_BULK_GENERATED' : 'REWARD_GENERATED',
        severity: 'info',
        rewardId: createdList.length === 1 ? createdList[0].id : null,
        campaignId: camp.id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { count: bulkCount, campaignName: camp.name },
      })

      return createdList
    })

    return res.json(201, {
      success: true,
      rewards: generated,
    })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Reward generation failed' })
  }
}

export async function handleAssignReward(req: ApiRequest, res: ApiResponse, rewardId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const holderName = String(b.holderName || '').trim()
  const rawPhone = String(b.phone || '').trim()
  const igHandle = normalizeInstagramHandle(b.instagramUsername) || null
  let customerId = b.customerId ? String(b.customerId).trim() : null

  if (!holderName) {
    return res.json(400, { success: false, error: 'Winner name is required.' })
  }

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(`SELECT * FROM reward_coupons WHERE id = $1 FOR UPDATE;`, [rewardId])
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Reward not found')
      if (cur.status === 'redeemed' || cur.status === 'revoked') {
        throw new Error(`Cannot reassign a ${cur.status} reward.`)
      }

      const phoneNorm = normalizePhone(rawPhone) || null
      const phoneMasked = phoneNorm ? maskPhone(phoneNorm) : null

      if (!customerId && phoneNorm && b.createCustomerIfMissing) {
        const custRes = await q(
          `SELECT id FROM customers WHERE RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 10) = $1 LIMIT 1;`,
          [phoneNorm]
        )
        if (custRes.rows[0]) {
          customerId = custRes.rows[0].id
        } else {
          customerId = generateId('cust')
          await q(
            `INSERT INTO customers (id, name, phone, total_spent, total_visits, loyalty_points, last_visit)
             VALUES ($1, $2, $3, 0, 0, 0, 'Reward Winner');`,
            [customerId, holderName, rawPhone]
          )
        }
      }

      await q(
        `UPDATE reward_coupons
         SET customer_id = $1,
             holder_name = $2,
             holder_phone_normalized = $3,
             holder_phone_masked = $4,
             instagram_username = $5,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $6;`,
        [customerId, holderName, phoneNorm, phoneMasked, igHandle, rewardId]
      )

      await writeAuditLog(q, {
        eventType: 'REWARD_WINNER_ASSIGNED',
        severity: 'info',
        rewardId,
        campaignId: cur.campaign_id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { holderName, phoneMasked, instagramUsername: igHandle },
      })
    })

    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Failed to assign winner' })
  }
}

export async function handleRegenerateRewardLink(req: ApiRequest, res: ApiResponse, rewardId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  try {
    const ipH = hashIp(req.ip)
    const rawClaimToken = generateSecureClaimToken()
    const tokenHash = hashToken(rawClaimToken)

    const details = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(
        `SELECT rc.*, camp.name as campaign_name
         FROM reward_coupons rc
         JOIN reward_campaigns camp ON camp.id = rc.campaign_id
         WHERE rc.id = $1 FOR UPDATE OF rc;`,
        [rewardId]
      )
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Reward not found')
      if (cur.status === 'redeemed' || cur.status === 'revoked' || cur.status === 'expired') {
        throw new Error(`Cannot regenerate claim link for a ${cur.status} reward.`)
      }

      await q(
        `UPDATE reward_coupons
         SET claim_token_hash = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2;`,
        [tokenHash, rewardId]
      )

      await writeAuditLog(q, {
        eventType: 'REWARD_LINK_REGENERATED',
        severity: 'warning',
        rewardId,
        campaignId: cur.campaign_id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { rewardCode: cur.reward_code, holderName: cur.holder_name },
      })

      return cur
    })

    const claimUrl = buildPublicClaimUrl(req, rawClaimToken)
    const discountLabel = formatDiscountLabel(details.discount_type, Number(details.discount_value))
    const dmMessage = buildInstagramDmMessage({
      holderName: details.holder_name,
      campaignName: details.campaign_name,
      discountLabel,
      claimUrl,
      expiresAt: details.redeem_expires_at,
    })

    return res.json(200, { success: true, claimUrl, dmMessage, rewardCode: details.reward_code })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Link regeneration failed' })
  }
}

export async function handleRevokeReward(req: ApiRequest, res: ApiResponse, rewardId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const reason = String(req.body?.reason || 'Revoked by administrator').trim()
  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(`SELECT * FROM reward_coupons WHERE id = $1 FOR UPDATE;`, [rewardId])
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Reward not found')
      if (cur.status === 'redeemed') {
        throw new Error('Reward has already been redeemed.')
      }

      await q(
        `UPDATE reward_reservations
         SET status = 'released', released_at = CURRENT_TIMESTAMP, release_reason = 'Reward revoked by admin'
         WHERE reward_id = $1 AND status = 'active';`,
        [rewardId]
      )
      await q(
        `UPDATE reward_coupons
         SET status = 'revoked',
             revoked_at = CURRENT_TIMESTAMP,
             revoked_by = $1,
             revoke_reason = $2,
             reserved_at = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3;`,
        [staff.id, reason, rewardId]
      )

      await writeAuditLog(q, {
        eventType: 'REWARD_REVOKED',
        severity: 'warning',
        rewardId,
        campaignId: cur.campaign_id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { rewardCode: cur.reward_code, reason },
      })
    })

    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Revoke failed' })
  }
}

export async function handleReissueReward(req: ApiRequest, res: ApiResponse, rewardId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const reason = String(req.body?.reason || '').trim()
  const extendDays = Math.max(1, Math.min(90, Math.floor(Number(req.body?.extendDays || 7))))
  if (!reason) {
    return res.json(400, { success: false, error: 'Explicit audit reason is required for exceptional reissue.' })
  }

  try {
    const ipH = hashIp(req.ip)
    const rawClaimToken = generateSecureClaimToken()
    const tokenHash = hashToken(rawClaimToken)

    const out = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const oldRes = await q(
        `SELECT rc.*, camp.name as campaign_name
         FROM reward_coupons rc
         JOIN reward_campaigns camp ON camp.id = rc.campaign_id
         WHERE rc.id = $1 FOR UPDATE OF rc;`,
        [rewardId]
      )
      const oldCoupon = oldRes.rows[0]
      if (!oldCoupon) throw new Error('Original reward not found')

      // Never mutate or delete the historical redemption record!
      // Instead mint a fresh linked reissue coupon row and preserve full immutable audit trail.
      const newId = generateId('rwd')
      const newCode = generateRewardCode()
      const expiry = new Date(Date.now() + extendDays * 24 * 60 * 60 * 1000)

      await q(
        `INSERT INTO reward_coupons (
           id, reward_code, campaign_id, claim_token_hash, customer_id,
           holder_name, holder_phone_normalized, holder_phone_masked, instagram_username,
           discount_type, discount_value, max_discount_paise, min_purchase_paise,
           status, claim_expires_at, redeem_expires_at, issued_by, reissue_count, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'issued',$14,$15,$16,$17,$18);`,
        [
          newId,
          newCode,
          oldCoupon.campaign_id,
          tokenHash,
          oldCoupon.customer_id,
          oldCoupon.holder_name,
          oldCoupon.holder_phone_normalized,
          oldCoupon.holder_phone_masked,
          oldCoupon.instagram_username,
          oldCoupon.discount_type,
          Number(oldCoupon.discount_value),
          oldCoupon.max_discount_paise !== null ? Number(oldCoupon.max_discount_paise) : null,
          Number(oldCoupon.min_purchase_paise || 0),
          expiry.toISOString(),
          expiry.toISOString(),
          staff.id,
          Number(oldCoupon.reissue_count || 0) + 1,
          `Admin Reissue of ${oldCoupon.reward_code}: ${reason}`,
        ]
      )

      await q(
        `UPDATE reward_coupons SET reissue_count = reissue_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
        [rewardId]
      )

      await writeAuditLog(q, {
        eventType: 'REWARD_ADMIN_REISSUED',
        severity: 'warning',
        rewardId: newId,
        campaignId: oldCoupon.campaign_id,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: {
          originalRewardId: oldCoupon.id,
          originalRewardCode: oldCoupon.reward_code,
          newRewardCode: newCode,
          extendDays,
          reason,
        },
      })

      return { newId, newCode, oldCoupon, expiry }
    })

    const claimUrl = buildPublicClaimUrl(req, rawClaimToken)
    const discountLabel = formatDiscountLabel(out.oldCoupon.discount_type, Number(out.oldCoupon.discount_value))
    const dmMessage = buildInstagramDmMessage({
      holderName: out.oldCoupon.holder_name,
      campaignName: out.oldCoupon.campaign_name,
      discountLabel,
      claimUrl,
      expiresAt: out.expiry,
    })

    return res.json(201, {
      success: true,
      reissued: {
        id: out.newId,
        rewardCode: out.newCode,
        claimUrl,
        dmMessage,
        expiresAt: out.expiry.toISOString(),
      },
    })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Admin reissue failed' })
  }
}

export async function handleListRedemptions(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const campaignId = String(req.query.campaignId || '').trim()
  const search = String(req.query.search || '').trim().toLowerCase()

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        rr.*,
        rc.reward_code,
        rc.discount_type,
        rc.discount_value,
        camp.name as campaign_name,
        camp.influencer_name
      FROM reward_redemptions rr
      JOIN reward_coupons rc ON rc.id = rr.reward_id
      JOIN reward_campaigns camp ON camp.id = rr.campaign_id
      ORDER BY rr.redeemed_at DESC
      LIMIT 400;
    `

    const filtered = rows
      .filter((r) => {
        if (campaignId && r.campaign_id !== campaignId) return false
        if (search) {
          const hay = `${r.invoice_no} ${r.reward_code} ${r.customer_name} ${r.campaign_name} ${r.cashier_name}`.toLowerCase()
          if (!hay.includes(search)) return false
        }
        return true
      })
      .map((r) => ({
        id: r.id,
        rewardId: r.reward_id,
        rewardCode: r.reward_code,
        campaignId: r.campaign_id,
        campaignName: r.campaign_name,
        influencerName: r.influencer_name || '',
        discountLabel: formatDiscountLabel(r.discount_type, Number(r.discount_value)),
        invoiceNo: r.invoice_no,
        customerId: r.customer_id,
        customerName: r.customer_name,
        customerPhoneMasked: r.customer_phone_masked || 'Not Provided',
        cashierName: r.cashier_name,
        billSubtotalRupees: Number(r.bill_subtotal_paise) / 100,
        discountAppliedRupees: Number(r.discount_applied_paise) / 100,
        billFinalTotalRupees: Number(r.bill_final_total_paise) / 100,
        dmVerifiedByCashier: Boolean(r.dm_verified_by_cashier),
        redeemedAt: r.redeemed_at,
      }))

    return res.json(200, { success: true, redemptions: filtered })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to fetch redemptions' })
  }
}

export async function handleListAuditLogs(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const severity = String(req.query.severity || '').trim()
  const campaignId = String(req.query.campaignId || '').trim()

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        al.*,
        rc.reward_code,
        camp.name as campaign_name
      FROM reward_audit_logs al
      LEFT JOIN reward_coupons rc ON rc.id = al.reward_id
      LEFT JOIN reward_campaigns camp ON camp.id = al.campaign_id
      ORDER BY al.created_at DESC
      LIMIT 300;
    `

    const filtered = rows
      .filter((r) => (!severity || r.severity === severity) && (!campaignId || r.campaign_id === campaignId))
      .map((r) => ({
        id: r.id,
        eventType: r.event_type,
        severity: r.severity,
        rewardId: r.reward_id,
        rewardCode: r.reward_code || null,
        campaignId: r.campaign_id,
        campaignName: r.campaign_name || null,
        actorType: r.actor_type,
        actorName: r.actor_name || 'System',
        details: r.details || {},
        createdAt: r.created_at,
      }))

    return res.json(200, { success: true, logs: filtered })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to fetch audit logs' })
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 4. INFLUENCER PROMO QR & SIMPLE FOLLOWER CLAIM WORKFLOW
 * ────────────────────────────────────────────────────────────────────────── */

function buildPromoUrl(req: ApiRequest, slug: string): string {
  const hostHeader = Array.isArray(req.headers['x-forwarded-host'])
    ? req.headers['x-forwarded-host'][0]
    : req.headers['x-forwarded-host'] || (Array.isArray(req.headers.host) ? req.headers.host[0] : req.headers.host)
  const protoHeader = Array.isArray(req.headers['x-forwarded-proto'])
    ? req.headers['x-forwarded-proto'][0]
    : req.headers['x-forwarded-proto']
  const base = getPublicAppUrl(hostHeader, protoHeader)
  return `${base}/promo/${slug}`
}

export async function handleListInfluencers(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        inf.*,
        camp.issued_count,
        camp.ends_at as campaign_ends_at,
        COALESCE((SELECT COUNT(*) FROM reward_coupons rc WHERE rc.campaign_id = inf.default_campaign_id AND rc.status = 'redeemed'), 0)::int as redeemed_count,
        COALESCE((SELECT SUM(rr.bill_final_total_paise) FROM reward_redemptions rr WHERE rr.campaign_id = inf.default_campaign_id), 0)::bigint as revenue_paise
      FROM reward_influencers inf
      JOIN reward_campaigns camp ON camp.id = inf.default_campaign_id
      ORDER BY inf.created_at DESC;
    `

    return res.json(200, {
      success: true,
      influencers: rows.map((r) => ({
        id: r.id,
        name: r.name,
        instagramHandle: r.instagram_handle ? `@${r.instagram_handle}` : '',
        promoSlug: r.promo_slug,
        promoUrl: buildPromoUrl(req, r.promo_slug),
        campaignId: r.default_campaign_id,
        discountPercent: Number(r.discount_percent),
        maxRewards: Number(r.max_rewards),
        issuedCount: Number(r.issued_count || 0),
        redeemedCount: Number(r.redeemed_count || 0),
        revenueRupees: Number((Number(r.revenue_paise || 0) / 100).toFixed(2)),
        status: r.status,
        createdAt: r.created_at,
      })),
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load influencers' })
  }
}

export async function handleCreateInfluencer(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const name = String(b.name || '').trim()
  const igHandle = normalizeInstagramHandle(b.instagramHandle) || null
  const discountPercent = Math.min(100, Math.max(1, Math.round(Number(b.discountPercent || 10))))
  const maxRewards = Math.min(5000, Math.max(1, Math.round(Number(b.maxRewards || 50))))

  if (!name) {
    return res.json(400, { success: false, error: 'Influencer name is required.' })
  }

  const infId = generateId('inf')
  const campId = generateId('cmp')
  const baseSlug =
    (igHandle || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'alan-creator'
  const promoSlug = `${baseSlug}-${infId.slice(-4)}`
  const campCode = `INF-${promoSlug.slice(0, 12).toUpperCase()}`
  const endsAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)

      await q(
        `INSERT INTO reward_campaigns (
           id, code, name, description, campaign_type, influencer_name,
           discount_type, discount_value, max_discount_paise, min_purchase_paise,
           max_rewards, redemption_limit_per_reward, transferable, allow_stacking,
           redemption_channel, default_reward_validity_days, terms_and_conditions,
           public_campaign_slug, status, starts_at, ends_at, created_by
         ) VALUES (
           $1,$2,$3,$4,'influencer_promo',$5,'percentage',$6,NULL,0,$7,1,FALSE,FALSE,'in_store',7,$8,$9,'active',CURRENT_TIMESTAMP,$10,$11
         );`,
        [
          campId,
          campCode,
          `${name} — ALAN Reel Offer`,
          `Exclusive ALAN store offer promoted by ${name}`,
          igHandle ? `@${igHandle}` : name,
          discountPercent * 100,
          maxRewards,
          'Single-use ALAN store pass. Valid for 7 days from claim. Non-transferable.',
          promoSlug,
          endsAt,
          staff.id,
        ]
      )

      await q(
        `INSERT INTO reward_influencers (
           id, name, instagram_handle, promo_slug, default_campaign_id,
           discount_percent, max_rewards, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8);`,
        [infId, name, igHandle, promoSlug, campId, discountPercent, maxRewards, staff.id]
      )

      await writeAuditLog(q, {
        eventType: 'INFLUENCER_CREATED',
        severity: 'info',
        campaignId: campId,
        actorType: 'admin',
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { influencerId: infId, name, promoSlug, discountPercent, maxRewards },
      })
    })

    return res.json(201, {
      success: true,
      influencer: {
        id: infId,
        name,
        instagramHandle: igHandle ? `@${igHandle}` : '',
        promoSlug,
        promoUrl: buildPromoUrl(req, promoSlug),
        campaignId: campId,
        discountPercent,
        maxRewards,
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to add influencer' })
  }
}

export async function handleUpdateInfluencer(req: ApiRequest, res: ApiResponse, influencerId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  try {
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(`SELECT * FROM reward_influencers WHERE id = $1 LIMIT 1;`, [influencerId])
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Influencer not found')

      const nextStatus = b.status === 'paused' ? 'paused' : b.status === 'active' ? 'active' : cur.status
      const nextPct =
        b.discountPercent !== undefined
          ? Math.min(100, Math.max(1, Math.round(Number(b.discountPercent))))
          : Number(cur.discount_percent)
      const nextMax =
        b.maxRewards !== undefined
          ? Math.min(5000, Math.max(1, Math.round(Number(b.maxRewards))))
          : Number(cur.max_rewards)

      await q(
        `UPDATE reward_influencers
         SET status = $1, discount_percent = $2, max_rewards = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4;`,
        [nextStatus, nextPct, nextMax, influencerId]
      )
      await q(
        `UPDATE reward_campaigns
         SET status = $1, discount_value = $2, max_rewards = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4;`,
        [nextStatus, nextPct * 100, nextMax, cur.default_campaign_id]
      )
    })

    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Failed to update influencer' })
  }
}

export async function handlePublicGetPromo(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`pub_promo:${hashIp(req.ip)}`, 60, 60)
  if (!rl.allowed) {
    return res.json(429, { success: false, error: 'Too many requests. Please wait a moment.' })
  }

  const slug = String(req.query.slug || '').trim().toLowerCase()
  if (!slug) {
    return res.json(404, { success: false, error: 'Invalid promo link.' })
  }

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        inf.name as influencer_name,
        inf.instagram_handle,
        inf.promo_slug,
        inf.discount_percent,
        inf.max_rewards,
        inf.status as inf_status,
        camp.name as campaign_name,
        camp.status as camp_status,
        camp.issued_count,
        camp.default_reward_validity_days,
        camp.ends_at
      FROM reward_influencers inf
      JOIN reward_campaigns camp ON camp.id = inf.default_campaign_id
      WHERE inf.promo_slug = ${slug}
      LIMIT 1;
    `
    const row = rows[0]
    if (!row) {
      return res.json(200, { success: false, state: 'invalid_link', error: 'Promo link not found.' })
    }

    const remainingPasses = Math.max(0, Number(row.max_rewards) - Number(row.issued_count || 0))
    const expired = new Date(row.ends_at).getTime() < Date.now()
    const active =
      row.inf_status === 'active' && row.camp_status === 'active' && remainingPasses > 0 && !expired

    return res.json(200, {
      success: true,
      promo: {
        slug: row.promo_slug,
        influencerName: row.influencer_name,
        instagramHandle: row.instagram_handle ? `@${row.instagram_handle}` : '',
        campaignName: row.campaign_name,
        discountPercent: Number(row.discount_percent),
        discountLabel: `${Number(row.discount_percent)}% OFF`,
        validityDays: Number(row.default_reward_validity_days || 7),
        remainingPasses,
        active,
        exhausted: remainingPasses <= 0,
        expired,
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Unable to load offer.' })
  }
}

export async function handlePublicClaimPromo(req: ApiRequest, res: ApiResponse) {
  const rl = await checkRateLimit(`pub_promo_claim:${hashIp(req.ip)}`, 15, 60)
  if (!rl.allowed) {
    return res.json(429, { success: false, error: `Please wait ${rl.retryAfterSeconds}s and retry.` })
  }

  const b = req.body || {}
  const slug = String(b.slug || '').trim().toLowerCase()
  const holderName = String(b.holderName || '').trim()
  const phoneNorm = normalizePhone(b.phone)
  const igHandle = normalizeInstagramHandle(b.instagramUsername) || null

  if (!slug || !holderName || phoneNorm.length < 10) {
    return res.json(400, {
      success: false,
      error: 'Enter your full name and a valid 10-digit mobile number.',
    })
  }

  try {
    const ipH = hashIp(req.ip)
    const ua = String(req.headers['user-agent'] || '').slice(0, 240)
    const result = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const rowRes = await q(
        `SELECT inf.*, camp.issued_count, camp.status as camp_status, camp.ends_at, camp.default_reward_validity_days
         FROM reward_influencers inf
         JOIN reward_campaigns camp ON camp.id = inf.default_campaign_id
         WHERE inf.promo_slug = $1
         FOR UPDATE OF camp;`,
        [slug]
      )
      const row = rowRes.rows[0]
      if (!row) {
        return { status: 404, body: { success: false, error: 'Promo offer not found.' } }
      }
      if (row.inf_status === 'paused' || row.status !== 'active' || row.camp_status !== 'active') {
        return { status: 400, body: { success: false, error: 'This influencer offer is currently paused.' } }
      }
      if (new Date(row.ends_at).getTime() < Date.now()) {
        return { status: 400, body: { success: false, error: 'This promo campaign has ended.' } }
      }

      // Enforce max 1 claim per mobile number on this influencer campaign
      const existingByPhone = await q(
        `SELECT id, reward_code, status FROM reward_coupons
         WHERE campaign_id = $1 AND holder_phone_normalized = $2
         LIMIT 1;`,
        [row.default_campaign_id, phoneNorm]
      )
      if (existingByPhone.rows[0]) {
        await writeAuditLog(q, {
          eventType: 'PROMO_DUPLICATE_PHONE_BLOCKED',
          severity: 'warning',
          rewardId: existingByPhone.rows[0].id,
          campaignId: row.default_campaign_id,
          actorType: 'customer',
          actorName: holderName,
          ipHash: ipH,
          details: { slug, phoneMasked: maskPhone(phoneNorm) },
        })
        return {
          status: 409,
          body: {
            success: false,
            error: `A pass (${existingByPhone.rows[0].reward_code}) was already claimed for this mobile number under this offer.`,
          },
        }
      }

      if (Number(row.issued_count || 0) >= Number(row.max_rewards)) {
        return {
          status: 400,
          body: { success: false, error: 'All passes for this influencer drop have been claimed.' },
        }
      }

      // Auto-link or create customer profile
      let customerId: string | null = null
      const custLookup = await q(
        `SELECT id FROM customers WHERE RIGHT(REGEXP_REPLACE(phone, '[^0-9]', '', 'g'), 10) = $1 LIMIT 1;`,
        [phoneNorm]
      )
      if (custLookup.rows[0]) {
        customerId = custLookup.rows[0].id
      } else {
        customerId = generateId('cust')
        await q(
          `INSERT INTO customers (id, name, phone, total_spent, total_visits, loyalty_points, last_visit)
           VALUES ($1, $2, $3, 0, 0, 0, 'Promo Pass Claim');`,
          [customerId, holderName, phoneNorm]
        )
      }

      const id = generateId('rwd')
      const rewardCode = generateRewardCode()
      const rawClaimToken = generateSecureClaimToken()
      const tokenHash = hashToken(rawClaimToken)
      const phoneMasked = maskPhone(phoneNorm)
      const validityDays = Number(row.default_reward_validity_days || 7)
      const expiry = new Date(
        Math.min(new Date(row.ends_at).getTime(), Date.now() + validityDays * 86400000)
      ).toISOString()

      await q(
        `INSERT INTO reward_coupons (
           id, reward_code, campaign_id, claim_token_hash, customer_id,
           holder_name, holder_phone_normalized, holder_phone_masked, instagram_username,
           discount_type, discount_value, max_discount_paise, min_purchase_paise,
           status, claim_expires_at, redeem_expires_at, claimed_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'percentage',$10,NULL,0,'available',$11,$11,CURRENT_TIMESTAMP);`,
        [
          id,
          rewardCode,
          row.default_campaign_id,
          tokenHash,
          customerId,
          holderName,
          phoneNorm,
          phoneMasked,
          igHandle,
          Number(row.discount_percent) * 100,
          expiry,
        ]
      )

      await q(
        `INSERT INTO reward_claims (id, reward_id, campaign_id, claim_ip_hash, user_agent_summary)
         VALUES ($1,$2,$3,$4,$5);`,
        [generateId('clm'), id, row.default_campaign_id, ipH, ua]
      )

      await q(
        `UPDATE reward_campaigns SET issued_count = issued_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $1;`,
        [row.default_campaign_id]
      )

      await writeAuditLog(q, {
        eventType: 'PROMO_REEL_CLAIMED',
        severity: 'info',
        rewardId: id,
        campaignId: row.default_campaign_id,
        actorType: 'customer',
        actorName: holderName,
        ipHash: ipH,
        details: { slug, rewardCode, phoneMasked },
      })

      return {
        status: 201,
        body: {
          success: true,
          claimToken: rawClaimToken,
          rewardCode,
          rewardPath: `/reward/${rawClaimToken}`,
        },
      }
    })

    return res.json(result.status, result.body)
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Unable to claim promo pass' })
  }
}
