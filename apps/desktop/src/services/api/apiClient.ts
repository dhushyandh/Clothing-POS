const AUTH_TOKEN_STORAGE_KEY = 'alan_pos_auth_token'
const DEFAULT_CLOUD_API_ORIGIN = 'https://alan-clothing.vercel.app'

let unauthorizedHandler: (() => void) | null = null

export function registerUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function getPublicAppOrigin(): string {
  const configured = (import.meta as any).env?.VITE_PUBLIC_APP_URL
  if (configured && String(configured).trim()) {
    return String(configured).trim().replace(/\/+$/, '')
  }
  if (typeof window !== 'undefined') {
    const { protocol, hostname, origin } = window.location
    if (
      (protocol === 'https:' || protocol === 'http:') &&
      hostname !== 'localhost' &&
      hostname !== '127.0.0.1' &&
      origin !== 'null'
    ) {
      return origin.replace(/\/+$/, '')
    }
  }
  return DEFAULT_CLOUD_API_ORIGIN
}

export function buildCouponShareUrl(couponCode: string): string {
  return `${getPublicAppOrigin()}/?coupon=${encodeURIComponent(couponCode.trim().toUpperCase())}`
}

export function extractCouponCode(rawInput: string): string {
  let value = String(rawInput || '').trim()
  if (/^https?:\/\//i.test(value) || /[?&](?:coupon|code)=/i.test(value)) {
    try {
      const parsed = new URL(value.startsWith('http') ? value : `https://alan.local/?${value.replace(/^[/?]+/, '')}`)
      const fromParam = parsed.searchParams.get('coupon') || parsed.searchParams.get('code')
      if (fromParam) value = fromParam
    } catch {
      const m = value.match(/[?&](?:coupon|code)=([^&#]+)/i)
      if (m?.[1]) value = decodeURIComponent(m[1])
    }
  }
  return value.trim().toUpperCase().replace(/\s+/g, '')
}

export function getApiBaseUrl(): string {
  const configured = (import.meta as any).env?.VITE_API_BASE_URL
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol
    if (proto === 'file:' || window.location.origin === 'null') {
      return (configured || DEFAULT_CLOUD_API_ORIGIN).replace(/\/+$/, '')
    }
  }
  if (configured && typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return ''
  }
  return ''
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    body?: any
    auth?: boolean
    signal?: AbortSignal
  } = {}
): Promise<T> {
  const method = options.method || 'GET'
  const url = `${getApiBaseUrl()}${path}`
  const headers: Record<string, string> = {}

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (options.auth !== false) {
    const token = getAuthToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }

  const res = await fetch(url, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  const data = await res.json().catch(() => ({
    success: false,
    error: `HTTP ${res.status} ${res.statusText}`,
  }))

  if (res.status === 401 && options.auth !== false) {
    setAuthToken(null)
    try {
      unauthorizedHandler?.()
    } catch {
      // ignore callback error
    }
  }

  if (!res.ok && data && typeof data === 'object' && data.success === undefined) {
    data.success = false
  }

  return data as T
}

export const couponsApi = {
  // Influencers
  listInfluencers(params?: { search?: string; status?: string }) {
    const q = new URLSearchParams()
    if (params?.search) q.set('search', params.search)
    if (params?.status) q.set('status', params.status)
    const qs = q.toString()
    return apiRequest(`/api/influencers${qs ? `?${qs}` : ''}`)
  },
  getInfluencerProfile(id: string) {
    return apiRequest(`/api/influencers/${encodeURIComponent(id)}`)
  },
  createInfluencer(payload: {
    name: string
    instagramUsername?: string
    phone?: string
    socialProfileUrl?: string
    notes?: string
    status?: 'active' | 'inactive'
  }) {
    return apiRequest('/api/influencers', { method: 'POST', body: payload })
  },
  updateInfluencer(
    id: string,
    payload: Partial<{
      name: string
      instagramUsername: string
      phone: string
      socialProfileUrl: string
      notes: string
      status: 'active' | 'inactive'
    }>
  ) {
    return apiRequest(`/api/influencers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  // Coupons & Analytics Dashboard
  listCoupons(params?: {
    search?: string
    status?: string
    influencerId?: string
    fromDate?: string
    toDate?: string
  }) {
    const q = new URLSearchParams()
    if (params?.search) q.set('search', params.search)
    if (params?.status) q.set('status', params.status)
    if (params?.influencerId) q.set('influencerId', params.influencerId)
    if (params?.fromDate) q.set('fromDate', params.fromDate)
    if (params?.toDate) q.set('toDate', params.toDate)
    const qs = q.toString()
    return apiRequest(`/api/coupons${qs ? `?${qs}` : ''}`)
  },
  createCoupon(payload: {
    couponName: string
    couponCode?: string
    couponType: 'public' | 'exclusive'
    influencerId?: string | null
    assignedCustomerId?: string | null
    assignedCustomerName?: string | null
    assignedCustomerPhone?: string | null
    discountPercent: number
    minPurchaseRupees?: number
    maxDiscountRupees?: number | null
    startsAt: string
    expiresAt: string
    maxRedemptions?: number
    onePerCustomer?: boolean
    allowStacking?: boolean
    status?: 'active' | 'inactive'
    notes?: string
  }) {
    return apiRequest('/api/coupons', { method: 'POST', body: payload })
  },
  updateCoupon(id: string, payload: any) {
    return apiRequest(`/api/coupons/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },
  listRedemptions(params?: { search?: string; influencerId?: string; couponId?: string }) {
    const q = new URLSearchParams()
    if (params?.search) q.set('search', params.search)
    if (params?.influencerId) q.set('influencerId', params.influencerId)
    if (params?.couponId) q.set('couponId', params.couponId)
    const qs = q.toString()
    return apiRequest(`/api/coupons/redemptions${qs ? `?${qs}` : ''}`)
  },
  listAuditLogs() {
    return apiRequest('/api/coupons/audit-logs')
  },
  reinstateRedemption(redemptionId: string, reason: string) {
    return apiRequest(`/api/coupons/redemptions/${encodeURIComponent(redemptionId)}/reinstate`, {
      method: 'POST',
      body: { reason },
    })
  },

  // POS Billing Validation, Eligible Coupons, Owner Discount Auth & Atomic Checkout
  validateCoupon(payload: {
    couponCode: string
    cartItems: any[]
    manualDiscountPercent: number
    hasGiftOrVoucher: boolean
    customerId?: string | null
    customerPhone?: string | null
  }) {
    return apiRequest('/api/coupons/validate', { method: 'POST', body: payload })
  },
  getEligibleCoupons(params?: { customerId?: string | null; phone?: string | null }) {
    const q = new URLSearchParams()
    if (params?.customerId) q.set('customerId', params.customerId)
    if (params?.phone) q.set('phone', params.phone)
    const qs = q.toString()
    return apiRequest(`/api/coupons/eligible${qs ? `?${qs}` : ''}`)
  },
  verifyOwnerDiscount(payload: { identifier?: string; secret: string; discountPercent: number }) {
    return apiRequest('/api/auth/verify-owner', { method: 'POST', body: payload })
  },
  checkoutWithCoupon(payload: {
    idempotencyKey: string
    couponCode?: string | null
    sale: any
  }) {
    return apiRequest('/api/coupons/checkout', { method: 'POST', body: payload })
  },
  getPublicCoupon(code: string) {
    return apiRequest(`/api/public/coupon/${encodeURIComponent(extractCouponCode(code))}`, {
      auth: false,
    })
  },
}
