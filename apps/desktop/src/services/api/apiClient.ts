const AUTH_TOKEN_STORAGE_KEY = 'alan_pos_auth_token'
const DEFAULT_CLOUD_API_ORIGIN = 'https://alan-clothing.vercel.app'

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

export function getApiBaseUrl(): string {
  const configured = (import.meta as any).env?.VITE_API_BASE_URL
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol
    if (proto === 'file:' || window.location.origin === 'null') {
      return (configured || DEFAULT_CLOUD_API_ORIGIN).replace(/\/+$/, '')
    }
  }
  if (configured && typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    // On localhost Vite dev we use the local /api middleware automatically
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

  if (!res.ok && data && typeof data === 'object' && data.success === undefined) {
    data.success = false
  }

  return data as T
}

export const rewardsApi = {
  // Public customer web endpoints (no auth header needed)
  getPublicClaim(token: string) {
    return apiRequest(`/api/rewards/public/claim?token=${encodeURIComponent(token)}`, { auth: false })
  },
  claimPublicReward(token: string) {
    return apiRequest('/api/rewards/public/claim', {
      method: 'POST',
      body: { token },
      auth: false,
    })
  },
  fetchDynamicQr(token: string) {
    return apiRequest('/api/rewards/public/qr', {
      method: 'POST',
      body: { token },
      auth: false,
    })
  },
  getPublicPromo(slug: string) {
    return apiRequest(`/api/rewards/public/promo?slug=${encodeURIComponent(slug)}`, { auth: false })
  },
  claimPublicPromo(payload: {
    slug: string
    holderName: string
    phone: string
    instagramUsername?: string
  }) {
    return apiRequest('/api/rewards/public/promo/claim', {
      method: 'POST',
      body: payload,
      auth: false,
    })
  },

  // Simple Influencers & Promo QR Management
  listInfluencers() {
    return apiRequest('/api/rewards/influencers')
  },
  createInfluencer(payload: {
    name: string
    instagramHandle?: string
    discountPercent: number
    maxRewards?: number
  }) {
    return apiRequest('/api/rewards/influencers', { method: 'POST', body: payload })
  },
  updateInfluencer(id: string, payload: { status?: 'active' | 'paused'; discountPercent?: number; maxRewards?: number }) {
    return apiRequest(`/api/rewards/influencers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  // POS checkout redemption endpoints
  reserveReward(payload: {
    qrInput: string
    sessionId: string
    terminalId?: string
    cartItems: any[]
    billDiscountPercent: number
    hasGiftOrVoucherInCart: boolean
    customerId?: string | null
    customerPhone?: string | null
  }) {
    return apiRequest('/api/rewards/pos/reserve', { method: 'POST', body: payload })
  },
  revalidateReward(payload: {
    reservationId: string
    sessionId: string
    cartItems: any[]
    billDiscountPercent: number
    hasGiftOrVoucherInCart: boolean
    customerId?: string | null
    customerPhone?: string | null
  }) {
    return apiRequest('/api/rewards/pos/revalidate', { method: 'POST', body: payload })
  },
  releaseReward(payload: { reservationId?: string; sessionId?: string; reason?: string }) {
    return apiRequest('/api/rewards/pos/release', { method: 'POST', body: payload })
  },
  redeemRewardAndCheckout(payload: {
    idempotencyKey: string
    reservationId: string
    sessionId: string
    dmVerifiedByCashier: boolean
    sale: any
  }) {
    return apiRequest('/api/rewards/pos/redeem', { method: 'POST', body: payload })
  },

  // Admin & Analytics endpoints
  getDashboard(params?: { campaignId?: string; fromDate?: string; toDate?: string }) {
    const q = new URLSearchParams()
    if (params?.campaignId) q.set('campaignId', params.campaignId)
    if (params?.fromDate) q.set('fromDate', params.fromDate)
    if (params?.toDate) q.set('toDate', params.toDate)
    const qs = q.toString()
    return apiRequest(`/api/rewards/dashboard${qs ? `?${qs}` : ''}`)
  },
  listCampaigns() {
    return apiRequest('/api/rewards/campaigns')
  },
  createCampaign(payload: any) {
    return apiRequest('/api/rewards/campaigns', { method: 'POST', body: payload })
  },
  updateCampaign(campaignId: string, payload: any) {
    return apiRequest(`/api/rewards/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'PATCH',
      body: payload,
    })
  },
  listRewards(params?: { campaignId?: string; status?: string; search?: string }) {
    const q = new URLSearchParams()
    if (params?.campaignId) q.set('campaignId', params.campaignId)
    if (params?.status) q.set('status', params.status)
    if (params?.search) q.set('search', params.search)
    const qs = q.toString()
    return apiRequest(`/api/rewards/coupons${qs ? `?${qs}` : ''}`)
  },
  generateRewards(payload: any) {
    return apiRequest('/api/rewards/coupons/generate', { method: 'POST', body: payload })
  },
  assignReward(rewardId: string, payload: any) {
    return apiRequest(`/api/rewards/coupons/${encodeURIComponent(rewardId)}/assign`, {
      method: 'POST',
      body: payload,
    })
  },
  regenerateRewardLink(rewardId: string) {
    return apiRequest(`/api/rewards/coupons/${encodeURIComponent(rewardId)}/regenerate-link`, {
      method: 'POST',
      body: {},
    })
  },
  revokeReward(rewardId: string, reason: string) {
    return apiRequest(`/api/rewards/coupons/${encodeURIComponent(rewardId)}/revoke`, {
      method: 'POST',
      body: { reason },
    })
  },
  reissueReward(rewardId: string, reason: string, extendDays = 7) {
    return apiRequest(`/api/rewards/coupons/${encodeURIComponent(rewardId)}/reissue`, {
      method: 'POST',
      body: { reason, extendDays },
    })
  },
  listRedemptions(params?: { campaignId?: string; search?: string }) {
    const q = new URLSearchParams()
    if (params?.campaignId) q.set('campaignId', params.campaignId)
    if (params?.search) q.set('search', params.search)
    const qs = q.toString()
    return apiRequest(`/api/rewards/redemptions${qs ? `?${qs}` : ''}`)
  },
  listAuditLogs(params?: { severity?: string; campaignId?: string }) {
    const q = new URLSearchParams()
    if (params?.severity) q.set('severity', params.severity)
    if (params?.campaignId) q.set('campaignId', params.campaignId)
    const qs = q.toString()
    return apiRequest(`/api/rewards/audit-logs${qs ? `?${qs}` : ''}`)
  },
}
