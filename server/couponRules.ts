import { normalizePhone } from './crypto.ts'

export type CouponDisplayStatus =
  | 'Active'
  | 'Scheduled'
  | 'Redeemed'
  | 'Limit reached'
  | 'Expired'
  | 'Disabled'

export interface CouponRecord {
  id: string
  coupon_name: string
  coupon_code: string
  coupon_type: 'public' | 'exclusive'
  influencer_id: string | null
  assigned_customer_id: string | null
  assigned_customer_name: string | null
  assigned_customer_phone: string | null
  discount_percent: number
  min_purchase_paise: number
  max_discount_paise: number | null
  starts_at: string | Date
  expires_at: string | Date
  max_redemptions: number
  redemption_count: number
  one_per_customer: boolean
  allow_stacking: boolean
  status: 'active' | 'inactive'
}

export interface CartEvalItem {
  productId: string
  unitPricePaise: number
  qty: number
  itemDiscountPaise: number
  gstPercent: number
}

export interface CouponEvalInput {
  coupon: CouponRecord
  cartItems: CartEvalItem[]
  manualDiscountPercent: number
  hasGiftOrVoucher: boolean
  customerId?: string | null
  customerPhone?: string | null
  customerAlreadyRedeemedCount?: number
  now?: Date
}

export interface CouponEvalResult {
  valid: boolean
  message: string
  errorCode?:
    | 'INVALID_OR_INACTIVE'
    | 'SCHEDULED'
    | 'EXPIRED'
    | 'ALREADY_REDEEMED'
    | 'LIMIT_REACHED'
    | 'MIN_PURCHASE_NOT_REACHED'
    | 'CUSTOMER_MISMATCH'
    | 'CUSTOMER_REQUIRED'
    | 'CUSTOMER_ALREADY_USED'
    | 'STACKING_DISABLED'
    | 'EMPTY_CART'
  subtotalPaise: number
  discountAppliedPaise: number
}

export function computeCouponDisplayStatus(
  coupon: Pick<
    CouponRecord,
    'status' | 'coupon_type' | 'redemption_count' | 'max_redemptions' | 'starts_at' | 'expires_at'
  >,
  now = new Date()
): CouponDisplayStatus {
  if (coupon.status !== 'active') return 'Disabled'
  if (coupon.coupon_type === 'exclusive' && Number(coupon.redemption_count) >= 1) {
    return 'Redeemed'
  }
  if (Number(coupon.redemption_count) >= Number(coupon.max_redemptions)) {
    return 'Limit reached'
  }
  const nowMs = now.getTime()
  if (new Date(coupon.starts_at).getTime() > nowMs) return 'Scheduled'
  if (new Date(coupon.expires_at).getTime() < nowMs) return 'Expired'
  return 'Active'
}

export function evaluateCouponEligibility(input: CouponEvalInput): CouponEvalResult {
  const now = input.now || new Date()
  const { coupon, cartItems } = input

  const netSubtotalPaise = cartItems.reduce(
    (sum, item) =>
      sum + Math.max(0, (item.unitPricePaise - item.itemDiscountPaise) * item.qty),
    0
  )

  const fail = (
    errorCode: NonNullable<CouponEvalResult['errorCode']>,
    message: string
  ): CouponEvalResult => ({
    valid: false,
    errorCode,
    message,
    subtotalPaise: netSubtotalPaise,
    discountAppliedPaise: 0,
  })

  if (!coupon || coupon.status !== 'active') {
    return fail('INVALID_OR_INACTIVE', 'Invalid or inactive coupon.')
  }

  const nowMs = now.getTime()
  if (new Date(coupon.starts_at).getTime() > nowMs) {
    return fail('SCHEDULED', 'Invalid or inactive coupon.')
  }
  if (new Date(coupon.expires_at).getTime() < nowMs) {
    return fail('EXPIRED', 'This coupon has expired.')
  }

  if (coupon.coupon_type === 'exclusive' && Number(coupon.redemption_count) >= 1) {
    return fail('ALREADY_REDEEMED', 'This coupon has already been redeemed.')
  }

  if (Number(coupon.redemption_count) >= Number(coupon.max_redemptions)) {
    return fail('LIMIT_REACHED', 'Redemption limit reached.')
  }

  // Assigned exclusive coupon customer check
  const assignedCustId = coupon.assigned_customer_id || null
  const assignedPhone = normalizePhone(coupon.assigned_customer_phone)
  const actualCustId = input.customerId || null
  const actualPhone = normalizePhone(input.customerPhone)

  if (assignedCustId || assignedPhone) {
    const idOk = Boolean(assignedCustId && actualCustId && assignedCustId === actualCustId)
    const phoneOk = Boolean(assignedPhone && actualPhone && assignedPhone === actualPhone)
    if (!idOk && !phoneOk) {
      return fail('CUSTOMER_MISMATCH', 'This coupon belongs to another customer.')
    }
  }

  // One redemption per customer enforcement (requires customer phone/record when enabled)
  if (coupon.one_per_customer) {
    if (!actualCustId && actualPhone.length < 7) {
      return fail(
        'CUSTOMER_REQUIRED',
        'Select or enter customer mobile number to validate this one-per-customer coupon.'
      )
    }
    if ((input.customerAlreadyRedeemedCount || 0) > 0) {
      return fail('CUSTOMER_ALREADY_USED', 'This customer has already used this coupon.')
    }
  }

  if (cartItems.length === 0 || netSubtotalPaise <= 0) {
    return fail('EMPTY_CART', 'Add products to the bill before applying a coupon.')
  }

  const hasItemDiscount = cartItems.some((i) => i.itemDiscountPaise > 0)
  const hasOtherDiscount =
    input.manualDiscountPercent > 0 || hasItemDiscount || input.hasGiftOrVoucher

  if (!coupon.allow_stacking && hasOtherDiscount) {
    return fail(
      'STACKING_DISABLED',
      'Coupons cannot be combined with manual or item discounts unless stacking is enabled.'
    )
  }

  if (coupon.min_purchase_paise > 0 && netSubtotalPaise < coupon.min_purchase_paise) {
    return fail('MIN_PURCHASE_NOT_REACHED', 'Minimum purchase amount not reached.')
  }

  const pct = Math.min(100, Math.max(1, Number(coupon.discount_percent)))
  let discountAppliedPaise = Math.round((netSubtotalPaise * pct) / 100)
  if (typeof coupon.max_discount_paise === 'number' && coupon.max_discount_paise > 0) {
    discountAppliedPaise = Math.min(discountAppliedPaise, coupon.max_discount_paise)
  }
  discountAppliedPaise = Math.max(0, Math.min(discountAppliedPaise, netSubtotalPaise))

  return {
    valid: true,
    message: 'Coupon applied successfully.',
    subtotalPaise: netSubtotalPaise,
    discountAppliedPaise,
  }
}
