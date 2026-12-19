import { normalizePhone } from './crypto.ts'

export interface CampaignRulesRecord {
  id: string
  name: string
  status: string
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  max_discount_paise: number | null
  min_purchase_paise: number
  allow_stacking: boolean
  eligible_category_ids: string[]
  eligible_product_ids: string[]
  starts_at: string | Date
  ends_at: string | Date
}

export interface CouponRulesRecord {
  id: string
  reward_code: string
  campaign_id: string
  customer_id: string | null
  holder_name: string
  holder_phone_normalized: string | null
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  max_discount_paise: number | null
  min_purchase_paise: number
  status: string
  claim_expires_at: string | Date
  redeem_expires_at: string | Date
  claimed_at: string | Date | null
}

export interface EvaluatedCartItem {
  productId: string
  categoryId: string
  unitPricePaise: number
  qty: number
  itemDiscountPaise: number
  gstPercent: number
}

export interface EligibilityInput {
  campaign: CampaignRulesRecord
  coupon: CouponRulesRecord
  cartItems: EvaluatedCartItem[]
  billDiscountPercent: number
  hasGiftOrVoucherInCart: boolean
  posCustomerId?: string | null
  posCustomerPhone?: string | null
  now?: Date
  activeSessionId?: string | null
  existingReservationSessionId?: string | null
}

export interface EligibilityResult {
  eligible: boolean
  errorCode?:
    | 'CAMPAIGN_INACTIVE'
    | 'REWARD_NOT_CLAIMED'
    | 'REWARD_ALREADY_REDEEMED'
    | 'REWARD_REVOKED'
    | 'REWARD_RESERVED'
    | 'REWARD_EXPIRED'
    | 'CUSTOMER_MISMATCH'
    | 'STACKING_DISABLED'
    | 'EMPTY_CART'
    | 'PRODUCT_NOT_ELIGIBLE'
    | 'MIN_PURCHASE_NOT_REACHED'
  errorMessage?: string
  eligibleSubtotalPaise: number
  cartSubtotalPaise: number
  discountAppliedPaise: number
}

export function formatDiscountLabel(discountType: 'percentage' | 'fixed', discountValue: number): string {
  if (discountType === 'percentage') {
    const pct = discountValue / 100
    return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}% OFF`
  }
  const rupees = discountValue / 100
  return `₹${Number.isInteger(rupees) ? rupees : rupees.toFixed(2)} OFF`
}

export function evaluateRewardEligibility(input: EligibilityInput): EligibilityResult {
  const now = input.now || new Date()
  const { campaign, coupon, cartItems } = input

  const cartSubtotalPaise = cartItems.reduce(
    (sum, item) => sum + Math.max(0, item.unitPricePaise * item.qty - item.itemDiscountPaise * item.qty),
    0
  )

  const fail = (
    errorCode: NonNullable<EligibilityResult['errorCode']>,
    errorMessage: string
  ): EligibilityResult => ({
    eligible: false,
    errorCode,
    errorMessage,
    eligibleSubtotalPaise: 0,
    cartSubtotalPaise,
    discountAppliedPaise: 0,
  })

  // 1. Check Coupon Terminal/Blocking Statuses
  if (coupon.status === 'redeemed') {
    return fail('REWARD_ALREADY_REDEEMED', 'Reward already redeemed.')
  }
  if (coupon.status === 'revoked') {
    return fail('REWARD_REVOKED', 'This reward has been revoked by administration.')
  }
  if (coupon.status === 'expired' || new Date(coupon.redeem_expires_at).getTime() < now.getTime()) {
    return fail('REWARD_EXPIRED', 'Reward has expired.')
  }
  if (coupon.status === 'issued' && !coupon.claimed_at) {
    return fail(
      'REWARD_NOT_CLAIMED',
      'Customer must open and claim their private reward link before redemption.'
    )
  }
  if (coupon.status === 'reserved') {
    const sameSession =
      input.activeSessionId &&
      input.existingReservationSessionId &&
      input.activeSessionId === input.existingReservationSessionId
    if (!sameSession) {
      return fail(
        'REWARD_RESERVED',
        'Reward is currently reserved by another active billing checkout.'
      )
    }
  }

  // 2. Check Campaign Activity & Dates
  if (campaign.status !== 'active') {
    return fail('CAMPAIGN_INACTIVE', `Campaign "${campaign.name}" is currently ${campaign.status}.`)
  }
  if (new Date(campaign.starts_at).getTime() > now.getTime()) {
    return fail('CAMPAIGN_INACTIVE', `Campaign "${campaign.name}" has not started yet.`)
  }
  if (new Date(campaign.ends_at).getTime() < now.getTime()) {
    return fail('REWARD_EXPIRED', `Campaign "${campaign.name}" has ended.`)
  }

  // 3. Verify Customer Identity Association (Prevent unrelated customer usage)
  const expectedPhone = normalizePhone(coupon.holder_phone_normalized)
  const expectedCustomerId = coupon.customer_id || null
  const actualPhone = normalizePhone(input.posCustomerPhone)
  const actualCustomerId = input.posCustomerId || null

  if (expectedCustomerId || expectedPhone) {
    const idMatches = Boolean(expectedCustomerId && actualCustomerId && expectedCustomerId === actualCustomerId)
    const phoneMatches = Boolean(expectedPhone && actualPhone && expectedPhone === actualPhone)

    if (!idMatches && !phoneMatches) {
      return fail(
        'CUSTOMER_MISMATCH',
        'Customer details do not match this reward. Attach the reward holder customer profile in POS.'
      )
    }
  }

  // 4. Cart Must Contain Real Sellable Garments
  if (cartItems.length === 0 || cartSubtotalPaise <= 0) {
    return fail('EMPTY_CART', 'Add garments to the bill before applying a reward.')
  }

  // 5. Discount Stacking Enforcement
  const hasItemDiscounts = cartItems.some((item) => item.itemDiscountPaise > 0)
  const hasOtherDiscounts = hasItemDiscounts || input.billDiscountPercent > 0 || input.hasGiftOrVoucherInCart
  if (!campaign.allow_stacking && hasOtherDiscounts) {
    return fail(
      'STACKING_DISABLED',
      'Discount stacking is disabled for this campaign. Clear bill/item/gift discounts first.'
    )
  }

  // 6. Product & Category Eligibility
  const allowedCategories = Array.isArray(campaign.eligible_category_ids)
    ? campaign.eligible_category_ids
    : []
  const allowedProducts = Array.isArray(campaign.eligible_product_ids)
    ? campaign.eligible_product_ids
    : []

  const eligibleItems = cartItems.filter((item) => {
    const catOk = allowedCategories.length === 0 || allowedCategories.includes(item.categoryId)
    const prodOk = allowedProducts.length === 0 || allowedProducts.includes(item.productId)
    return catOk && prodOk
  })

  if (eligibleItems.length === 0) {
    return fail('PRODUCT_NOT_ELIGIBLE', 'Product not eligible for this reward campaign.')
  }

  const eligibleSubtotalPaise = eligibleItems.reduce(
    (sum, item) => sum + Math.max(0, item.unitPricePaise * item.qty - item.itemDiscountPaise * item.qty),
    0
  )

  // 7. Minimum Purchase Amount Check (use strictest between coupon and campaign)
  const minRequiredPaise = Math.max(coupon.min_purchase_paise || 0, campaign.min_purchase_paise || 0)
  if (eligibleSubtotalPaise < minRequiredPaise) {
    return fail(
      'MIN_PURCHASE_NOT_REACHED',
      `Minimum eligible purchase amount of ₹${(minRequiredPaise / 100).toLocaleString('en-IN')} not reached.`
    )
  }

  // 8. Calculate Exact Discount in Minor Units (Paise)
  const discountType = coupon.discount_type || campaign.discount_type
  const discountValue = coupon.discount_value || campaign.discount_value
  const maxCapPaise = coupon.max_discount_paise ?? campaign.max_discount_paise

  let rawDiscountPaise = 0
  if (discountType === 'percentage') {
    rawDiscountPaise = Math.round((eligibleSubtotalPaise * discountValue) / 10000)
  } else {
    rawDiscountPaise = discountValue
  }

  if (typeof maxCapPaise === 'number' && maxCapPaise > 0) {
    rawDiscountPaise = Math.min(rawDiscountPaise, maxCapPaise)
  }

  const discountAppliedPaise = Math.max(0, Math.min(rawDiscountPaise, eligibleSubtotalPaise))

  return {
    eligible: true,
    eligibleSubtotalPaise,
    cartSubtotalPaise,
    discountAppliedPaise,
  }
}
