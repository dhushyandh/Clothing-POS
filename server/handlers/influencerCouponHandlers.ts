import {
  generateExclusiveCouponCode,
  generateId,
  hashIp,
  normalizeCouponCode,
  normalizeInstagramHandle,
  normalizePhone,
  verifyPassword,
} from '../crypto.ts'
import { getSql, withTransaction } from '../db.ts'
import { isAdminRole, requireStaffAuth } from '../auth.ts'
import type { ApiRequest, ApiResponse } from '../http.ts'
import { checkRateLimit } from '../rateLimit.ts'
import {
  computeCouponDisplayStatus,
  evaluateCouponEligibility,
  type CartEvalItem,
  type CouponRecord,
} from '../couponRules.ts'

async function writeCouponAuditLog(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  entry: {
    eventType: string
    severity?: 'info' | 'warning' | 'critical'
    couponId?: string | null
    influencerId?: string | null
    actorId?: string | null
    actorName?: string | null
    ipHash?: string | null
    details?: Record<string, any>
  }
) {
  await queryFn(
    `INSERT INTO coupon_audit_logs (
       id, event_type, severity, coupon_id, influencer_id,
       actor_id, actor_name, ip_hash, details
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb);`,
    [
      generateId('caud'),
      entry.eventType,
      entry.severity || 'info',
      entry.couponId || null,
      entry.influencerId || null,
      entry.actorId || null,
      entry.actorName || null,
      entry.ipHash || null,
      JSON.stringify(entry.details || {}),
    ]
  )
}

function parseCouponRow(row: any): CouponRecord {
  return {
    id: row.id,
    coupon_name: row.coupon_name,
    coupon_code: row.coupon_code,
    coupon_type: row.coupon_type,
    influencer_id: row.influencer_id || null,
    assigned_customer_id: row.assigned_customer_id || null,
    assigned_customer_name: row.assigned_customer_name || null,
    assigned_customer_phone: row.assigned_customer_phone || null,
    discount_percent: Number(row.discount_percent),
    min_purchase_paise: Number(row.min_purchase_paise || 0),
    max_discount_paise:
      row.max_discount_paise !== null && row.max_discount_paise !== undefined
        ? Number(row.max_discount_paise)
        : null,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    max_redemptions: Number(row.max_redemptions || 1),
    redemption_count: Number(row.redemption_count || 0),
    one_per_customer: Boolean(row.one_per_customer),
    allow_stacking: Boolean(row.allow_stacking),
    status: row.status,
  }
}

async function buildAuthoritativeCartItems(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  rawItems: any[]
): Promise<CartEvalItem[]> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return []

  const productIds = Array.from(
    new Set(
      rawItems
        .map((i) => String(i.productId || i.product?.id || '').trim())
        .filter((id) => id && !id.startsWith('gift-'))
    )
  )

  const dbProducts = new Map<string, { sellingPrice: number; gstPercent: number }>()
  if (productIds.length > 0) {
    const res = await queryFn(
      `SELECT id, CAST(selling_price AS FLOAT) as selling_price, CAST(gst_percent AS FLOAT) as gst_percent
       FROM products WHERE id = ANY($1::varchar[]);`,
      [productIds]
    )
    for (const r of res.rows) {
      dbProducts.set(String(r.id), {
        sellingPrice: Number(r.selling_price || 0),
        gstPercent: Number(r.gst_percent || 0),
      })
    }
  }

  const out: CartEvalItem[] = []
  for (const item of rawItems) {
    const productId = String(item.productId || item.product?.id || '').trim()
    if (!productId || productId.startsWith('gift-')) continue
    const qty = Math.max(1, Math.floor(Number(item.qty || 1)))
    const dbMatch = dbProducts.get(productId)
    const unitPrice = dbMatch
      ? dbMatch.sellingPrice
      : Math.max(0, Number(item.unitPrice ?? item.price ?? item.product?.sellingPrice ?? 0))
    const gstPercent = dbMatch
      ? dbMatch.gstPercent
      : Math.max(0, Number(item.gstPercent ?? item.product?.gstPercent ?? 0))
    const itemDiscount = Math.max(
      0,
      Math.min(unitPrice, Number(item.discountAmount ?? item.discount ?? 0))
    )
    out.push({
      productId,
      unitPricePaise: Math.round(unitPrice * 100),
      qty,
      itemDiscountPaise: Math.round(itemDiscount * 100),
      gstPercent,
    })
  }
  return out
}

async function countCustomerRedemptionsForCoupon(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  couponId: string,
  customerId?: string | null,
  customerPhone?: string | null
): Promise<number> {
  const normPhone = normalizePhone(customerPhone)
  if (!customerId && normPhone.length < 7) return 0

  if (customerId && normPhone.length >= 7) {
    const res = await queryFn(
      `SELECT COUNT(*)::int as cnt
       FROM coupon_redemptions
       WHERE coupon_id = $1
         AND status = 'redeemed'
         AND (customer_id = $2 OR customer_phone_normalized = $3);`,
      [couponId, customerId, normPhone]
    )
    return Number(res.rows[0]?.cnt || 0)
  }

  if (customerId) {
    const res = await queryFn(
      `SELECT COUNT(*)::int as cnt
       FROM coupon_redemptions
       WHERE coupon_id = $1 AND status = 'redeemed' AND customer_id = $2;`,
      [couponId, customerId]
    )
    return Number(res.rows[0]?.cnt || 0)
  }

  const res = await queryFn(
    `SELECT COUNT(*)::int as cnt
     FROM coupon_redemptions
     WHERE coupon_id = $1 AND status = 'redeemed' AND customer_phone_normalized = $2;`,
    [couponId, normPhone]
  )
  return Number(res.rows[0]?.cnt || 0)
}

/* ──────────────────────────────────────────────────────────────────────────
 * 1. INFLUENCER MANAGEMENT ENDPOINTS
 * ────────────────────────────────────────────────────────────────────────── */

export async function handleListInfluencers(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const search = String(req.query.search || '').trim().toLowerCase()
  const statusFilter = String(req.query.status || '').trim().toLowerCase()

  try {
    const sql = getSql()
    const [infRows, couponRows, redemptionRows] = await Promise.all([
      sql`SELECT * FROM influencers ORDER BY created_at DESC;`,
      sql`SELECT * FROM coupons ORDER BY created_at DESC;`,
      sql`SELECT * FROM coupon_redemptions WHERE status = 'redeemed' ORDER BY redeemed_at DESC;`,
    ])

    const now = new Date()
    const mapped = infRows
      .filter((inf) => {
        if (statusFilter && inf.status !== statusFilter) return false
        if (search) {
          const hay = `${inf.name} ${inf.instagram_username || ''} ${inf.phone || ''}`.toLowerCase()
          if (!hay.includes(search)) return false
        }
        return true
      })
      .map((inf) => {
        const assocCoupons = couponRows.filter((c) => c.influencer_id === inf.id)
        const assocRedemptions = redemptionRows.filter((r) => r.influencer_id === inf.id)
        const activeOffers = assocCoupons.filter(
          (c) => computeCouponDisplayStatus(parseCouponRow(c), now) === 'Active'
        ).length
        const expiredOffers = assocCoupons.filter(
          (c) => computeCouponDisplayStatus(parseCouponRow(c), now) === 'Expired'
        ).length
        const totalSalesPaise = assocRedemptions.reduce(
          (s, r) => s + Number(r.bill_final_total_paise || 0),
          0
        )
        const totalDiscountsPaise = assocRedemptions.reduce(
          (s, r) => s + Number(r.discount_applied_paise || 0),
          0
        )

        return {
          id: inf.id,
          name: inf.name,
          instagramUsername: inf.instagram_username ? `@${normalizeInstagramHandle(inf.instagram_username)}` : '',
          phone: inf.phone || '',
          socialProfileUrl: inf.social_profile_url || '',
          notes: inf.notes || '',
          status: inf.status,
          couponsCount: assocCoupons.length,
          activeOffers,
          expiredOffers,
          totalRedemptions: assocRedemptions.length,
          totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
          totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
          createdAt: inf.created_at,
        }
      })

    return res.json(200, { success: true, influencers: mapped })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load influencers' })
  }
}

export async function handleGetInfluencerProfile(
  req: ApiRequest,
  res: ApiResponse,
  influencerId: string
) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  try {
    const sql = getSql()
    const [infRows, couponRows, redemptionRows] = await Promise.all([
      sql`SELECT * FROM influencers WHERE id = ${influencerId} LIMIT 1;`,
      sql`SELECT * FROM coupons WHERE influencer_id = ${influencerId} ORDER BY created_at DESC;`,
      sql`
        SELECT cr.*, c.coupon_name, c.coupon_code
        FROM coupon_redemptions cr
        JOIN coupons c ON c.id = cr.coupon_id
        WHERE cr.influencer_id = ${influencerId}
        ORDER BY cr.redeemed_at DESC
        LIMIT 200;
      `,
    ])

    const inf = infRows[0]
    if (!inf) {
      return res.json(404, { success: false, error: 'Influencer not found.' })
    }

    const now = new Date()
    const mappedCoupons = couponRows.map((c) => {
      const parsed = parseCouponRow(c)
      return {
        id: c.id,
        couponName: c.coupon_name,
        couponCode: c.coupon_code,
        couponType: c.coupon_type,
        discountPercent: Number(c.discount_percent),
        maxRedemptions: Number(c.max_redemptions),
        redemptionCount: Number(c.redemption_count),
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        displayStatus: computeCouponDisplayStatus(parsed, now),
        status: c.status,
      }
    })

    const activeRedemptions = redemptionRows.filter((r) => r.status === 'redeemed')
    const totalSalesPaise = activeRedemptions.reduce(
      (s, r) => s + Number(r.bill_final_total_paise || 0),
      0
    )
    const totalDiscountsPaise = activeRedemptions.reduce(
      (s, r) => s + Number(r.discount_applied_paise || 0),
      0
    )

    return res.json(200, {
      success: true,
      profile: {
        id: inf.id,
        name: inf.name,
        instagramUsername: inf.instagram_username ? `@${normalizeInstagramHandle(inf.instagram_username)}` : '',
        phone: inf.phone || '',
        socialProfileUrl: inf.social_profile_url || '',
        notes: inf.notes || '',
        status: inf.status,
        createdAt: inf.created_at,
        totalRedemptions: activeRedemptions.length,
        totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
        activeOffers: mappedCoupons.filter((c) => c.displayStatus === 'Active').length,
        expiredOffers: mappedCoupons.filter((c) => c.displayStatus === 'Expired').length,
        coupons: mappedCoupons,
        redemptions: redemptionRows.map((r) => ({
          id: r.id,
          couponCode: r.coupon_code,
          couponName: r.coupon_name,
          invoiceNo: r.invoice_no,
          customerName: r.customer_name,
          cashierName: r.cashier_name,
          discountAppliedRupees: Number(r.discount_applied_paise) / 100,
          billFinalTotalRupees: Number(r.bill_final_total_paise) / 100,
          status: r.status,
          redeemedAt: r.redeemed_at,
        })),
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load influencer profile' })
  }
}

export async function handleCreateInfluencer(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const name = String(b.name || '').trim()
  if (!name) {
    return res.json(400, { success: false, error: 'Influencer name is required.' })
  }

  const id = generateId('inf')
  const ig = normalizeInstagramHandle(b.instagramUsername) || null
  const phone = String(b.phone || '').trim() || null
  const socialUrl = String(b.socialProfileUrl || '').trim() || null
  const notes = String(b.notes || '').trim() || null
  const status = b.status === 'inactive' ? 'inactive' : 'active'

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      await q(
        `INSERT INTO influencers (
           id, name, instagram_username, phone, social_profile_url, notes, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8);`,
        [id, name, ig, phone, socialUrl, notes, status, staff.id]
      )
      await writeCouponAuditLog(q, {
        eventType: 'INFLUENCER_CREATED',
        severity: 'info',
        influencerId: id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { name, instagramUsername: ig, status },
      })
    })
    return res.json(201, { success: true, influencerId: id })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to create influencer' })
  }
}

export async function handleUpdateInfluencer(
  req: ApiRequest,
  res: ApiResponse,
  influencerId: string
) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(`SELECT * FROM influencers WHERE id = $1 LIMIT 1;`, [influencerId])
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Influencer not found')

      const nextName = b.name !== undefined ? String(b.name).trim() || cur.name : cur.name
      const nextIg =
        b.instagramUsername !== undefined
          ? normalizeInstagramHandle(b.instagramUsername) || null
          : cur.instagram_username
      const nextPhone = b.phone !== undefined ? String(b.phone || '').trim() || null : cur.phone
      const nextSocial =
        b.socialProfileUrl !== undefined
          ? String(b.socialProfileUrl || '').trim() || null
          : cur.social_profile_url
      const nextNotes = b.notes !== undefined ? String(b.notes || '').trim() || null : cur.notes
      const nextStatus =
        b.status === 'inactive' ? 'inactive' : b.status === 'active' ? 'active' : cur.status

      await q(
        `UPDATE influencers
         SET name = $1,
             instagram_username = $2,
             phone = $3,
             social_profile_url = $4,
             notes = $5,
             status = $6,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7;`,
        [nextName, nextIg, nextPhone, nextSocial, nextNotes, nextStatus, influencerId]
      )
      await writeCouponAuditLog(q, {
        eventType: 'INFLUENCER_UPDATED',
        severity: 'info',
        influencerId,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { name: nextName, status: nextStatus },
      })
    })
    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Failed to update influencer' })
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 2. COUPON MANAGEMENT & DASHBOARD ENDPOINTS
 * ────────────────────────────────────────────────────────────────────────── */

export async function handleListCoupons(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const search = String(req.query.search || '').trim().toLowerCase()
  const statusFilter = String(req.query.status || '').trim()
  const influencerFilter = String(req.query.influencerId || '').trim()
  const fromDate = String(req.query.fromDate || '').trim()
  const toDate = String(req.query.toDate || '').trim()

  try {
    const sql = getSql()
    const [couponRows, redemptionRows] = await Promise.all([
      sql`
        SELECT c.*, i.name as influencer_name, i.instagram_username as influencer_ig
        FROM coupons c
        LEFT JOIN influencers i ON i.id = c.influencer_id
        ORDER BY c.created_at DESC;
      `,
      sql`SELECT * FROM coupon_redemptions WHERE status = 'redeemed';`,
    ])

    const now = new Date()
    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null
    const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null

    const mappedAll = couponRows.map((c) => {
      const displayStatus = computeCouponDisplayStatus(parseCouponRow(c), now)
      return {
        id: c.id,
        couponName: c.coupon_name,
        couponCode: c.coupon_code,
        couponType: c.coupon_type,
        influencerId: c.influencer_id || null,
        influencerName: c.influencer_name || null,
        influencerIg: c.influencer_ig ? `@${normalizeInstagramHandle(c.influencer_ig)}` : null,
        assignedCustomerId: c.assigned_customer_id || null,
        assignedCustomerName: c.assigned_customer_name || null,
        assignedCustomerPhone: c.assigned_customer_phone || null,
        discountPercent: Number(c.discount_percent),
        minPurchaseRupees: Number(c.min_purchase_paise || 0) / 100,
        maxDiscountRupees:
          c.max_discount_paise !== null && c.max_discount_paise !== undefined
            ? Number(c.max_discount_paise) / 100
            : null,
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        maxRedemptions: Number(c.max_redemptions),
        redemptionCount: Number(c.redemption_count),
        onePerCustomer: Boolean(c.one_per_customer),
        allowStacking: Boolean(c.allow_stacking),
        status: c.status,
        displayStatus,
        notes: c.notes || '',
        createdAt: c.created_at,
      }
    })

    const filteredCoupons = mappedAll.filter((c) => {
      if (influencerFilter && c.influencerId !== influencerFilter) return false
      if (statusFilter && c.displayStatus !== statusFilter) return false
      if (fromMs && new Date(c.createdAt).getTime() < fromMs) return false
      if (toMs && new Date(c.createdAt).getTime() > toMs) return false
      if (search) {
        const hay = `${c.couponCode} ${c.couponName} ${c.influencerName || ''} ${c.assignedCustomerName || ''} ${c.assignedCustomerPhone || ''}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      return true
    })

    const filteredRedemptions = redemptionRows.filter((r) => {
      if (influencerFilter && r.influencer_id !== influencerFilter) return false
      if (fromMs && new Date(r.redeemed_at).getTime() < fromMs) return false
      if (toMs && new Date(r.redeemed_at).getTime() > toMs) return false
      return true
    })

    const activeCoupons = mappedAll.filter((c) => c.displayStatus === 'Active').length
    const redeemedCoupons = mappedAll.filter(
      (c) => c.displayStatus === 'Redeemed' || c.redemptionCount > 0
    ).length
    const expiredCoupons = mappedAll.filter((c) => c.displayStatus === 'Expired').length
    const totalSalesPaise = filteredRedemptions.reduce(
      (sum, r) => sum + Number(r.bill_final_total_paise || 0),
      0
    )
    const totalDiscountsPaise = filteredRedemptions.reduce(
      (sum, r) => sum + Number(r.discount_applied_paise || 0),
      0
    )

    return res.json(200, {
      success: true,
      summary: {
        activeCoupons,
        redeemedCoupons,
        expiredCoupons,
        totalSalesGeneratedRupees: Number((totalSalesPaise / 100).toFixed(2)),
        totalDiscountsProvidedRupees: Number((totalDiscountsPaise / 100).toFixed(2)),
      },
      coupons: filteredCoupons,
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to fetch coupons' })
  }
}

export async function handleCreateCoupon(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  const couponName = String(b.couponName || '').trim()
  const couponType: 'public' | 'exclusive' =
    b.couponType === 'exclusive' ? 'exclusive' : 'public'

  if (!couponName) {
    return res.json(400, { success: false, error: 'Coupon name is required.' })
  }

  let couponCode = normalizeCouponCode(b.couponCode)
  if (!couponCode) {
    couponCode =
      couponType === 'exclusive'
        ? generateExclusiveCouponCode()
        : `ALAN${Math.floor(1000 + Math.random() * 9000)}`
  }
  if (couponCode.length < 3) {
    return res.json(400, { success: false, error: 'Coupon code must be at least 3 characters.' })
  }

  const discountPercent = Math.round(Number(b.discountPercent))
  if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 100) {
    return res.json(400, { success: false, error: 'Discount percentage must be between 1% and 100%.' })
  }

  const minPurchasePaise = Math.max(0, Math.round(Number(b.minPurchaseRupees || 0) * 100))
  const maxDiscountPaise =
    b.maxDiscountRupees !== null &&
    b.maxDiscountRupees !== undefined &&
    b.maxDiscountRupees !== ''
      ? Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100))
      : null

  const startsAt = b.startsAt ? new Date(b.startsAt) : new Date()
  const expiresAt = b.expiresAt
    ? new Date(b.expiresAt)
    : new Date(startsAt.getTime() + 7 * 86400000)

  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
    return res.json(400, { success: false, error: 'Valid start and expiry date/time required.' })
  }
  if (expiresAt.getTime() < startsAt.getTime()) {
    return res.json(400, { success: false, error: 'Expiry date and time must be after start.' })
  }

  const maxRedemptions =
    couponType === 'exclusive' ? 1 : Math.max(1, Math.floor(Number(b.maxRedemptions || 50)))
  const onePerCustomer = couponType === 'exclusive' ? true : Boolean(b.onePerCustomer)
  const allowStacking = Boolean(b.allowStacking)
  const status = b.status === 'inactive' ? 'inactive' : 'active'

  const assignedCustomerId = b.assignedCustomerId ? String(b.assignedCustomerId).trim() : null
  const assignedCustomerName = b.assignedCustomerName ? String(b.assignedCustomerName).trim() : null
  const assignedCustomerPhone = b.assignedCustomerPhone
    ? normalizePhone(b.assignedCustomerPhone) || null
    : null

  const id = generateId('cpn')
  const influencerId = b.influencerId ? String(b.influencerId).trim() : null

  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      await q(
        `INSERT INTO coupons (
           id, coupon_name, coupon_code, coupon_type, influencer_id,
           assigned_customer_id, assigned_customer_name, assigned_customer_phone,
           discount_percent, min_purchase_paise, max_discount_paise,
           starts_at, expires_at, max_redemptions, redemption_count,
           one_per_customer, allow_stacking, status, notes, created_by
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,0,$15,$16,$17,$18,$19
         );`,
        [
          id,
          couponName,
          couponCode,
          couponType,
          influencerId,
          assignedCustomerId,
          assignedCustomerName,
          assignedCustomerPhone,
          discountPercent,
          minPurchasePaise,
          maxDiscountPaise,
          startsAt.toISOString(),
          expiresAt.toISOString(),
          maxRedemptions,
          onePerCustomer,
          allowStacking,
          status,
          b.notes ? String(b.notes).trim() : null,
          staff.id,
        ]
      )
      await writeCouponAuditLog(q, {
        eventType: 'COUPON_CREATED',
        severity: 'info',
        couponId: id,
        influencerId,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { couponName, couponCode, couponType, discountPercent, maxRedemptions },
      })
    })
    return res.json(201, { success: true, couponId: id, couponCode })
  } catch (err: any) {
    if (String(err?.code) === '23505') {
      return res.json(409, {
        success: false,
        error: `Coupon code "${couponCode}" already exists. Choose a different code.`,
      })
    }
    return res.json(500, { success: false, error: err?.message || 'Failed to create coupon' })
  }
}

export async function handleUpdateCoupon(req: ApiRequest, res: ApiResponse, couponId: string) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const b = req.body || {}
  try {
    const ipH = hashIp(req.ip)
    await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const curRes = await q(`SELECT * FROM coupons WHERE id = $1 LIMIT 1;`, [couponId])
      const cur = curRes.rows[0]
      if (!cur) throw new Error('Coupon not found')

      const nextStatus =
        b.status === 'inactive' ? 'inactive' : b.status === 'active' ? 'active' : cur.status
      const nextName = b.couponName !== undefined ? String(b.couponName).trim() : cur.coupon_name
      const nextDiscount =
        b.discountPercent !== undefined
          ? Math.min(100, Math.max(1, Math.round(Number(b.discountPercent))))
          : Number(cur.discount_percent)
      const nextMinPaise =
        b.minPurchaseRupees !== undefined
          ? Math.max(0, Math.round(Number(b.minPurchaseRupees) * 100))
          : Number(cur.min_purchase_paise)
      const nextMaxDiscPaise =
        b.maxDiscountRupees !== undefined
          ? b.maxDiscountRupees === null || b.maxDiscountRupees === ''
            ? null
            : Math.max(0, Math.round(Number(b.maxDiscountRupees) * 100))
          : cur.max_discount_paise
      const nextMaxRedeem =
        cur.coupon_type === 'exclusive'
          ? 1
          : b.maxRedemptions !== undefined
          ? Math.max(1, Math.floor(Number(b.maxRedemptions)))
          : Number(cur.max_redemptions)
      const nextExpiresAt = b.expiresAt ? new Date(b.expiresAt).toISOString() : cur.expires_at
      const nextOnePer =
        b.onePerCustomer !== undefined ? Boolean(b.onePerCustomer) : Boolean(cur.one_per_customer)
      const nextStacking =
        b.allowStacking !== undefined ? Boolean(b.allowStacking) : Boolean(cur.allow_stacking)

      await q(
        `UPDATE coupons
         SET coupon_name = $1,
             discount_percent = $2,
             min_purchase_paise = $3,
             max_discount_paise = $4,
             max_redemptions = $5,
             expires_at = $6,
             one_per_customer = $7,
             allow_stacking = $8,
             status = $9,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $10;`,
        [
          nextName,
          nextDiscount,
          nextMinPaise,
          nextMaxDiscPaise,
          nextMaxRedeem,
          nextExpiresAt,
          nextOnePer,
          nextStacking,
          nextStatus,
          couponId,
        ]
      )
      await writeCouponAuditLog(q, {
        eventType: 'COUPON_UPDATED',
        severity: 'info',
        couponId,
        influencerId: cur.influencer_id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: { couponCode: cur.coupon_code, status: nextStatus, discountPercent: nextDiscount },
      })
    })
    return res.json(200, { success: true })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Failed to update coupon' })
  }
}

export async function handleListCouponRedemptions(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const search = String(req.query.search || '').trim().toLowerCase()
  const influencerId = String(req.query.influencerId || '').trim()
  const couponId = String(req.query.couponId || '').trim()

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        cr.*,
        c.coupon_name,
        c.coupon_code,
        c.coupon_type,
        c.discount_percent,
        i.name as influencer_name
      FROM coupon_redemptions cr
      JOIN coupons c ON c.id = cr.coupon_id
      LEFT JOIN influencers i ON i.id = cr.influencer_id
      ORDER BY cr.redeemed_at DESC
      LIMIT 400;
    `

    const filtered = rows
      .filter((r) => {
        if (influencerId && r.influencer_id !== influencerId) return false
        if (couponId && r.coupon_id !== couponId) return false
        if (search) {
          const hay = `${r.invoice_no} ${r.coupon_code} ${r.coupon_name} ${r.customer_name} ${r.cashier_name} ${r.influencer_name || ''}`.toLowerCase()
          if (!hay.includes(search)) return false
        }
        return true
      })
      .map((r) => ({
        id: r.id,
        couponId: r.coupon_id,
        couponName: r.coupon_name,
        couponCode: r.coupon_code,
        couponType: r.coupon_type,
        discountPercent: Number(r.discount_percent),
        influencerId: r.influencer_id,
        influencerName: r.influencer_name || '—',
        saleId: r.sale_id,
        invoiceNo: r.invoice_no,
        customerId: r.customer_id,
        customerName: r.customer_name,
        customerPhone: r.customer_phone_normalized || '',
        cashierName: r.cashier_name,
        billSubtotalRupees: Number(r.bill_subtotal_paise) / 100,
        discountAppliedRupees: Number(r.discount_applied_paise) / 100,
        billFinalTotalRupees: Number(r.bill_final_total_paise) / 100,
        status: r.status,
        reinstatedAt: r.reinstated_at,
        reinstateReason: r.reinstate_reason,
        redeemedAt: r.redeemed_at,
      }))

    return res.json(200, { success: true, redemptions: filtered })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load redemptions' })
  }
}

export async function handleListCouponAuditLogs(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT al.*, c.coupon_code, i.name as influencer_name
      FROM coupon_audit_logs al
      LEFT JOIN coupons c ON c.id = al.coupon_id
      LEFT JOIN influencers i ON i.id = al.influencer_id
      ORDER BY al.created_at DESC
      LIMIT 300;
    `
    return res.json(200, {
      success: true,
      logs: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        severity: r.severity,
        couponCode: r.coupon_code || null,
        influencerName: r.influencer_name || null,
        actorName: r.actor_name || 'System',
        details: r.details || {},
        createdAt: r.created_at,
      })),
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to load audit logs' })
  }
}

export async function handleReinstateCouponRedemption(
  req: ApiRequest,
  res: ApiResponse,
  redemptionId: string
) {
  const staff = await requireStaffAuth(req, res, { adminOnly: true })
  if (!staff) return

  const reason = String(req.body?.reason || '').trim()
  if (!reason) {
    return res.json(400, { success: false, error: 'Audit reason is required to reinstate a coupon.' })
  }

  try {
    const ipH = hashIp(req.ip)
    const out = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)
      const rdmRes = await q(
        `SELECT * FROM coupon_redemptions WHERE id = $1 FOR UPDATE;`,
        [redemptionId]
      )
      const rdm = rdmRes.rows[0]
      if (!rdm) throw new Error('Redemption record not found')
      if (rdm.status === 'reinstated') {
        throw new Error('This coupon redemption has already been reinstated.')
      }

      const cpnRes = await q(`SELECT * FROM coupons WHERE id = $1 FOR UPDATE;`, [rdm.coupon_id])
      const cpn = cpnRes.rows[0]

      await q(
        `UPDATE coupon_redemptions
         SET status = 'reinstated',
             reinstated_at = CURRENT_TIMESTAMP,
             reinstated_by = $1,
             reinstate_reason = $2
         WHERE id = $3;`,
        [staff.id, reason, redemptionId]
      )

      await q(
        `UPDATE coupons
         SET redemption_count = GREATEST(0, redemption_count - 1),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1;`,
        [rdm.coupon_id]
      )

      await writeCouponAuditLog(q, {
        eventType: 'COUPON_REINSTATED',
        severity: 'warning',
        couponId: rdm.coupon_id,
        influencerId: rdm.influencer_id,
        actorId: staff.id,
        actorName: staff.name,
        ipHash: ipH,
        details: {
          redemptionId,
          couponCode: cpn?.coupon_code,
          invoiceNo: rdm.invoice_no,
          reason,
        },
      })

      return { couponCode: cpn?.coupon_code }
    })
    return res.json(200, { success: true, reinstatedCouponCode: out.couponCode })
  } catch (err: any) {
    return res.json(400, { success: false, error: err?.message || 'Reinstatement failed' })
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 3. POS VALIDATION, ELIGIBLE COUPONS & ATOMIC CHECKOUT ENDPOINTS
 * ────────────────────────────────────────────────────────────────────────── */

export async function handleValidateCoupon(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  // Rate limit against coupon code guessing
  const rl = await checkRateLimit(`pos_cpn:${staff.id}`, 60, 60)
  if (!rl.allowed) {
    return res.json(429, {
      success: false,
      error: `Too many coupon validation attempts. Retry in ${rl.retryAfterSeconds}s.`,
    })
  }

  const b = req.body || {}
  const couponCode = normalizeCouponCode(b.couponCode)
  if (!couponCode) {
    return res.json(400, { success: false, error: 'Enter or scan a coupon code.' })
  }

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT c.*, i.name as influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.coupon_code = ${couponCode}
      LIMIT 1;
    `
    const row = rows[0]
    if (!row) {
      await sql`
        INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
        VALUES (${generateId('caud')}, 'COUPON_GUESS_NOT_FOUND', 'warning', ${staff.id}, ${staff.name}, ${hashIp(req.ip)}, ${JSON.stringify({ couponCode })});
      `
      return res.json(404, { success: false, error: 'Invalid or inactive coupon.' })
    }

    const coupon = parseCouponRow(row)
    const cartItems = await buildAuthoritativeCartItems(
      (text, params) => sql.query(text, params).then((r: any) => ({ rows: Array.isArray(r) ? r : r.rows || [] })),
      b.cartItems || []
    )
    const customerId = b.customerId ? String(b.customerId) : null
    const customerPhone = b.customerPhone ? String(b.customerPhone) : null
    const priorUses = coupon.one_per_customer
      ? await countCustomerRedemptionsForCoupon(
          (text, params) => sql.query(text, params).then((r: any) => ({ rows: Array.isArray(r) ? r : r.rows || [] })),
          coupon.id,
          customerId,
          customerPhone
        )
      : 0

    const evalRes = evaluateCouponEligibility({
      coupon,
      cartItems,
      manualDiscountPercent: Math.max(0, Number(b.manualDiscountPercent || 0)),
      hasGiftOrVoucher: Boolean(b.hasGiftOrVoucher),
      customerId,
      customerPhone,
      customerAlreadyRedeemedCount: priorUses,
    })

    if (!evalRes.valid) {
      return res.json(400, {
        success: false,
        errorCode: evalRes.errorCode,
        error: evalRes.message,
      })
    }

    const discountRupees = Number((evalRes.discountAppliedPaise / 100).toFixed(2))
    const subtotalRupees = Number((evalRes.subtotalPaise / 100).toFixed(2))

    return res.json(200, {
      success: true,
      message: evalRes.message,
      coupon: {
        id: coupon.id,
        couponName: coupon.coupon_name,
        couponCode: coupon.coupon_code,
        couponType: coupon.coupon_type,
        influencerId: coupon.influencer_id,
        influencerName: row.influencer_name || null,
        discountPercent: coupon.discount_percent,
        discountAmountRupees: discountRupees,
        subtotalRupees,
        allowStacking: coupon.allow_stacking,
        onePerCustomer: coupon.one_per_customer,
        expiresAt: coupon.expires_at,
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Coupon validation failed' })
  }
}

export async function handleGetEligibleCustomerCoupons(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const customerId = String(req.query.customerId || '').trim()
  const customerPhone = normalizePhone(req.query.phone)

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT c.*, i.name as influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.status = 'active'
        AND c.starts_at <= CURRENT_TIMESTAMP
        AND c.expires_at >= CURRENT_TIMESTAMP
        AND c.redemption_count < c.max_redemptions
      ORDER BY c.created_at DESC
      LIMIT 100;
    `

    const now = new Date()
    const eligible = rows
      .filter((c) => {
        if (computeCouponDisplayStatus(parseCouponRow(c), now) !== 'Active') return false
        if (c.assigned_customer_id || c.assigned_customer_phone) {
          const idMatch = Boolean(customerId && c.assigned_customer_id === customerId)
          const phMatch = Boolean(
            customerPhone && normalizePhone(c.assigned_customer_phone) === customerPhone
          )
          return idMatch || phMatch
        }
        return true
      })
      .map((c) => ({
        id: c.id,
        couponName: c.coupon_name,
        couponCode: c.coupon_code,
        couponType: c.coupon_type,
        influencerName: c.influencer_name || null,
        discountPercent: Number(c.discount_percent),
        minPurchaseRupees: Number(c.min_purchase_paise || 0) / 100,
        maxDiscountRupees:
          c.max_discount_paise !== null ? Number(c.max_discount_paise) / 100 : null,
        assignedToCustomer: Boolean(c.assigned_customer_id || c.assigned_customer_phone),
        expiresAt: c.expires_at,
      }))

    return res.json(200, { success: true, coupons: eligible })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Failed to list eligible coupons' })
  }
}

export async function handleVerifyOwnerAuthorization(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const identifier = String(req.body?.identifier || '').trim().toLowerCase()
  const secret = String(req.body?.secret || '')
  if (!secret) {
    return res.json(400, { success: false, error: 'Owner password or PIN is required.' })
  }

  try {
    const sql = getSql()
    const rows = identifier
      ? await sql`
          SELECT id, name, username, role, status, password_hash, pin_hash
          FROM staff
          WHERE LOWER(email) = ${identifier} OR LOWER(username) = ${identifier}
          LIMIT 1;
        `
      : await sql`
          SELECT id, name, username, role, status, password_hash, pin_hash
          FROM staff
          WHERE status = 'Active';
        `

    const admins = rows.filter(
      (r) => String(r.status).toLowerCase() === 'active' && isAdminRole(r.role)
    )
    const matched = admins.find(
      (a) => verifyPassword(secret, a.password_hash) || verifyPassword(secret, a.pin_hash)
    )

    if (!matched) {
      await sql`
        INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
        VALUES (${generateId('caud')}, 'OWNER_AUTH_FAILED', 'warning', ${staff.id}, ${staff.name}, ${hashIp(req.ip)}, ${JSON.stringify({ requestedBy: staff.name })});
      `
      return res.json(403, { success: false, error: 'Invalid Owner / Admin password or PIN.' })
    }

    await sql`
      INSERT INTO coupon_audit_logs (id, event_type, severity, actor_id, actor_name, ip_hash, details)
      VALUES (${generateId('caud')}, 'HIGH_DISCOUNT_AUTHORIZED', 'info', ${matched.id}, ${matched.name}, ${hashIp(req.ip)}, ${JSON.stringify({ cashier: staff.name, requestedDiscountPercent: req.body?.discountPercent })});
    `

    return res.json(200, {
      success: true,
      authorizedBy: matched.name,
      authorizerId: matched.id,
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Authorization verification failed' })
  }
}

export async function handleCheckoutWithCoupon(req: ApiRequest, res: ApiResponse) {
  const staff = await requireStaffAuth(req, res)
  if (!staff) return

  const b = req.body || {}
  const idempotencyKey = String(b.idempotencyKey || '').trim()
  const sale = b.sale || {}
  const couponCode = b.couponCode ? normalizeCouponCode(b.couponCode) : ''

  if (!idempotencyKey || !sale.invoiceNo) {
    return res.json(400, {
      success: false,
      error: 'idempotencyKey and invoice details are required.',
    })
  }

  try {
    const ipH = hashIp(req.ip)
    const outcome = await withTransaction(async (client) => {
      const q = (text: string, params?: any[]) => client.query(text, params)

      // 1. Idempotency check across sales table
      const existingSale = await q(
        `SELECT id, invoice_no, CAST(grand_total AS FLOAT) as grand_total,
                CAST(COALESCE(coupon_discount, 0) AS FLOAT) as coupon_discount,
                coupon_code
         FROM sales WHERE idempotency_key = $1 LIMIT 1;`,
        [idempotencyKey]
      )
      if (existingSale.rows[0]) {
        const prev = existingSale.rows[0]
        return {
          status: 200,
          body: {
            success: true,
            idempotentReplay: true,
            checkout: {
              saleId: prev.id,
              invoiceNo: prev.invoice_no,
              couponCode: prev.coupon_code || null,
              couponDiscountRupees: Number(prev.coupon_discount || 0),
              grandTotalRupees: Number(prev.grand_total || 0),
            },
          },
        }
      }

      const rawItems = Array.isArray(sale.items) ? sale.items : []
      const cartItems = await buildAuthoritativeCartItems(q, rawItems)
      if (cartItems.length === 0) {
        return { status: 400, body: { success: false, error: 'Bill must contain at least one item.' } }
      }

      const manualDiscountPercent = Math.min(100, Math.max(0, Number(sale.manualDiscountPercent || 0)))
      const voucherDiscountRupees = Math.max(0, Number(sale.voucherDiscountAmount || 0))
      const hasGiftOrVoucher = Boolean(sale.claimedGift || voucherDiscountRupees > 0)

      let couponRow: any = null
      let couponDiscountPaise = 0
      let influencerName: string | null = null

      if (couponCode) {
        const cpnRes = await q(
          `SELECT c.*, i.name as influencer_name
           FROM coupons c
           LEFT JOIN influencers i ON i.id = c.influencer_id
           WHERE c.coupon_code = $1
           FOR UPDATE OF c;`,
          [couponCode]
        )
        couponRow = cpnRes.rows[0]
        if (!couponRow) {
          return { status: 404, body: { success: false, error: 'Invalid or inactive coupon.' } }
        }
        influencerName = couponRow.influencer_name || null

        const parsedCoupon = parseCouponRow(couponRow)
        const priorUses = parsedCoupon.one_per_customer
          ? await countCustomerRedemptionsForCoupon(
              q,
              parsedCoupon.id,
              sale.customerId || null,
              sale.customerPhone || null
            )
          : 0

        const evalRes = evaluateCouponEligibility({
          coupon: parsedCoupon,
          cartItems,
          manualDiscountPercent,
          hasGiftOrVoucher,
          customerId: sale.customerId || null,
          customerPhone: sale.customerPhone || null,
          customerAlreadyRedeemedCount: priorUses,
        })

        if (!evalRes.valid) {
          await writeCouponAuditLog(q, {
            eventType: 'COUPON_CHECKOUT_REJECTED',
            severity: 'warning',
            couponId: parsedCoupon.id,
            influencerId: parsedCoupon.influencer_id,
            actorId: staff.id,
            actorName: staff.name,
            ipHash: ipH,
            details: { errorCode: evalRes.errorCode, error: evalRes.message, invoiceNo: sale.invoiceNo },
          })
          return { status: 400, body: { success: false, errorCode: evalRes.errorCode, error: evalRes.message } }
        }
        couponDiscountPaise = evalRes.discountAppliedPaise
      }

      // Compute exact bill totals in paise
      const subtotalPaise = cartItems.reduce((s, i) => s + i.unitPricePaise * i.qty, 0)
      const itemDiscountPaise = cartItems.reduce((s, i) => s + i.itemDiscountPaise * i.qty, 0)
      const voucherPaise = Math.round(voucherDiscountRupees * 100)
      const netBeforeManualPaise = Math.max(0, subtotalPaise - itemDiscountPaise - voucherPaise)
      const manualDiscountPaise = Math.round((netBeforeManualPaise * manualDiscountPercent) / 100)
      const afterManualPaise = Math.max(0, netBeforeManualPaise - manualDiscountPaise)
      const effectiveCouponPaise = Math.min(couponDiscountPaise, afterManualPaise)
      const taxablePaise = Math.max(0, afterManualPaise - effectiveCouponPaise)

      const rawTaxPaise = cartItems.reduce((acc, item) => {
        const net = Math.max(0, (item.unitPricePaise - item.itemDiscountPaise) * item.qty)
        return acc + Math.round((net * item.gstPercent) / 100)
      }, 0)

      // Scale tax proportionally to post-discount taxable ratio cleanly (zero tax when 100% discounted!)
      const preDiscountBasePaise = Math.max(1, subtotalPaise - itemDiscountPaise)
      const taxScale = Math.max(0, Math.min(1, taxablePaise / preDiscountBasePaise))
      const taxPaise = Math.round(rawTaxPaise * taxScale)

      const rawGrandTotalPaise = taxablePaise + taxPaise
      const grandTotalPaise =
        sale.roundingEnabled === false ? rawGrandTotalPaise : Math.round(rawGrandTotalPaise / 100) * 100

      const subtotalRupees = Number((subtotalPaise / 100).toFixed(2))
      const itemDiscountRupees = Number((itemDiscountPaise / 100).toFixed(2))
      const manualDiscountRupees = Number((manualDiscountPaise / 100).toFixed(2))
      const couponDiscountRupees = Number((effectiveCouponPaise / 100).toFixed(2))
      const totalBillDiscountRupees = Number((manualDiscountRupees + couponDiscountRupees).toFixed(2))
      const taxRupees = Number((taxPaise / 100).toFixed(2))
      const grandTotalRupees = Number((grandTotalPaise / 100).toFixed(2))
      const totalSavingsRupees = Number(
        (itemDiscountRupees + manualDiscountRupees + couponDiscountRupees + voucherDiscountRupees).toFixed(2)
      )

      const saleId = String(sale.id || generateId('sale'))
      const saleDate = String(sale.date || new Date().toISOString())
      const effectivePaymentMethod =
        grandTotalRupees === 0 ? 'Zero-Value Invoice' : String(sale.paymentMethod || 'Cash')

      // 2. Persist sale row atomically
      await q(
        `INSERT INTO sales (
           id, invoice_no, billing_mode, sale_date, customer_id, customer_name, customer_phone,
           subtotal, item_discount_total, bill_discount, tax_total, grand_total, payment_method,
           split_details, cashier_name, status, return_status, is_paid, paid_at,
           customer_visits_count, customer_loyalty_points, claimed_gift, total_savings,
           coupon_id, coupon_code, influencer_id, coupon_discount,
           manual_discount_percent, discount_authorized_by, idempotency_key, notes, items
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Completed','None',TRUE,$16,
           $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29::jsonb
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
          totalBillDiscountRupees,
          taxRupees,
          grandTotalRupees,
          effectivePaymentMethod,
          sale.splitDetails ? JSON.stringify(sale.splitDetails) : null,
          staff.name,
          sale.paidAt || saleDate,
          Number(sale.customerVisitsCount || 1),
          Number(sale.customerLoyaltyPoints || 0),
          sale.claimedGift || null,
          totalSavingsRupees,
          couponRow?.id || null,
          couponRow?.coupon_code || null,
          couponRow?.influencer_id || null,
          couponDiscountRupees,
          manualDiscountPercent,
          sale.discountAuthorizedBy || null,
          idempotencyKey,
          sale.notes || null,
          JSON.stringify(rawItems),
        ]
      )

      // 3. Deduct inventory & log stock movements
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
              item.variantSize || item.size || null,
              -qty,
              prevStock,
              newStock,
              sale.invoiceNo,
              couponRow ? `Sale with ALAN Coupon ${couponRow.coupon_code}` : `Sale to ${sale.customerName || 'Customer'}`,
              staff.name,
              new Date().toLocaleString('en-IN'),
            ]
          )
        }
      }

      // 4. Update customer totals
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

      // 5. Mark coupon redeemed & record ledger ONLY now on confirmed checkout
      let redemptionId: string | null = null
      if (couponRow) {
        redemptionId = generateId('crdm')
        await q(
          `INSERT INTO coupon_redemptions (
             id, coupon_id, influencer_id, sale_id, invoice_no,
             customer_id, customer_name, customer_phone_normalized,
             cashier_id, cashier_name,
             bill_subtotal_paise, discount_applied_paise, bill_final_total_paise,
             status, idempotency_key
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'redeemed',$14);`,
          [
            redemptionId,
            couponRow.id,
            couponRow.influencer_id || null,
            saleId,
            sale.invoiceNo,
            sale.customerId || null,
            String(sale.customerName || 'Walk-in Customer'),
            normalizePhone(sale.customerPhone) || null,
            staff.id,
            staff.name,
            subtotalPaise,
            effectiveCouponPaise,
            grandTotalPaise,
            idempotencyKey,
          ]
        )

        await q(
          `UPDATE coupons
           SET redemption_count = redemption_count + 1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1;`,
          [couponRow.id]
        )

        await writeCouponAuditLog(q, {
          eventType: 'COUPON_REDEEMED',
          severity: 'info',
          couponId: couponRow.id,
          influencerId: couponRow.influencer_id,
          actorId: staff.id,
          actorName: staff.name,
          ipHash: ipH,
          details: {
            redemptionId,
            saleId,
            invoiceNo: sale.invoiceNo,
            couponCode: couponRow.coupon_code,
            couponDiscountRupees,
            grandTotalRupees,
          },
        })
      }

      return {
        status: 200,
        body: {
          success: true,
          checkout: {
            saleId,
            redemptionId,
            invoiceNo: sale.invoiceNo,
            couponId: couponRow?.id || null,
            couponCode: couponRow?.coupon_code || null,
            couponName: couponRow?.coupon_name || null,
            influencerId: couponRow?.influencer_id || null,
            influencerName,
            discountPercent: couponRow ? Number(couponRow.discount_percent) : 0,
            couponDiscountRupees,
            manualDiscountPercent,
            manualDiscountRupees,
            totalBillDiscountRupees,
            subtotalRupees,
            taxRupees,
            grandTotalRupees,
            totalSavingsRupees,
            paymentMethod: effectivePaymentMethod,
          },
        },
      }
    })

    return res.json(outcome.status, outcome.body)
  } catch (err: any) {
    if (String(err?.code) === '23505') {
      return res.json(409, {
        success: false,
        error: 'Duplicate checkout or coupon redemption prevented at database level.',
      })
    }
    return res.json(500, { success: false, error: err?.message || 'Checkout transaction failed' })
  }
}

export async function handlePublicGetCoupon(req: ApiRequest, res: ApiResponse, rawCode: string) {
  const rl = await checkRateLimit(`pubcpn:${req.ip}`, 40, 60)
  if (!rl.allowed) {
    return res.json(429, { success: false, error: 'Too many requests. Please try again in a moment.' })
  }

  const code = normalizeCouponCode(rawCode)
  if (!code || code.length < 2 || code.length > 64) {
    return res.json(400, { success: false, error: 'Invalid coupon code.' })
  }

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT
        c.coupon_code,
        c.coupon_name,
        c.coupon_type,
        c.discount_percent,
        c.min_purchase_paise,
        c.max_discount_paise,
        c.starts_at,
        c.expires_at,
        c.max_redemptions,
        c.redemption_count,
        c.one_per_customer,
        c.allow_stacking,
        c.status,
        c.assigned_customer_name,
        i.name AS influencer_name
      FROM coupons c
      LEFT JOIN influencers i ON i.id = c.influencer_id
      WHERE c.coupon_code = ${code}
      LIMIT 1;
    `

    const c = rows[0]
    if (!c) {
      return res.json(404, {
        success: false,
        error: 'This ALAN coupon code was not found or may have been removed.',
      })
    }

    const displayStatus = computeCouponDisplayStatus(c)
    const assignedFirstName = c.assigned_customer_name
      ? String(c.assigned_customer_name).trim().split(/\s+/)[0]
      : null

    return res.json(200, {
      success: true,
      coupon: {
        couponCode: c.coupon_code,
        couponName: c.coupon_name,
        couponType: c.coupon_type,
        influencerName: c.influencer_name || null,
        discountPercent: Number(c.discount_percent),
        minPurchaseRupees: Number((Number(c.min_purchase_paise || 0) / 100).toFixed(2)),
        maxDiscountRupees:
          c.max_discount_paise !== null && c.max_discount_paise !== undefined
            ? Number((Number(c.max_discount_paise) / 100).toFixed(2))
            : null,
        startsAt: c.starts_at,
        expiresAt: c.expires_at,
        onePerCustomer: Boolean(c.one_per_customer),
        allowStacking: Boolean(c.allow_stacking),
        displayStatus,
        assignedToFirstName: assignedFirstName,
      },
    })
  } catch (err: any) {
    return res.json(500, { success: false, error: err?.message || 'Could not load coupon details' })
  }
}
