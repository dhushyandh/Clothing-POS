import type { ApiRequest, ApiResponse } from './http.ts'
import { getSql } from './db.ts'
import {
  handleGoogleAuth,
  handleLogin,
  handleSessionCheck,
  handleUpdateStaffCredential,
} from './handlers/authHandlers.ts'
import { handlePosSaveEntity, handlePosSync } from './handlers/posSyncHandlers.ts'
import {
  handleCheckoutWithCoupon,
  handleCreateCoupon,
  handleCreateInfluencer,
  handleGetEligibleCustomerCoupons,
  handleGetInfluencerProfile,
  handleListCouponAuditLogs,
  handleListCouponRedemptions,
  handleListCoupons,
  handleListInfluencers,
  handlePublicGetCoupon,
  handleReinstateCouponRedemption,
  handleUpdateCoupon,
  handleUpdateInfluencer,
  handleValidateCoupon,
  handleVerifyOwnerAuthorization,
} from './handlers/influencerCouponHandlers.ts'

export async function routeApiRequest(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.json(204, { ok: true })
    return
  }

  const path = req.path.replace(/\/+$/, '') || '/'
  const method = req.method.toUpperCase()

  try {
    // Health
    if (path === '/api/health' && method === 'GET') {
      const sql = getSql()
      await sql`SELECT 1;`
      return res.json(200, { ok: true, service: 'alan-pos-api' })
    }

    // Staff Authentication & Owner Discount Authorization
    if (path === '/api/auth/login' && method === 'POST') {
      return await handleLogin(req, res)
    }
    if (path === '/api/auth/google' && method === 'POST') {
      return await handleGoogleAuth(req, res)
    }
    if (path === '/api/auth/session' && method === 'GET') {
      return await handleSessionCheck(req, res)
    }
    if (path === '/api/auth/staff-credential' && method === 'POST') {
      return await handleUpdateStaffCredential(req, res)
    }
    if (path === '/api/auth/verify-owner' && method === 'POST') {
      return await handleVerifyOwnerAuthorization(req, res)
    }

    // POS Sync & Persistence
    if (path === '/api/pos/sync' && method === 'GET') {
      return await handlePosSync(req, res)
    }
    if (path === '/api/pos/entity' && method === 'POST') {
      return await handlePosSaveEntity(req, res)
    }

    // Influencer Management
    if (path === '/api/influencers' && method === 'GET') {
      return await handleListInfluencers(req, res)
    }
    if (path === '/api/influencers' && method === 'POST') {
      return await handleCreateInfluencer(req, res)
    }
    const infMatch = path.match(/^\/api\/influencers\/([^/]+)$/)
    if (infMatch) {
      const infId = decodeURIComponent(infMatch[1])
      if (method === 'GET') return await handleGetInfluencerProfile(req, res, infId)
      if (method === 'PATCH' || method === 'PUT') return await handleUpdateInfluencer(req, res, infId)
    }

    // Coupon Management, POS Validation, Checkout & Audit
    if (path === '/api/coupons' && method === 'GET') {
      return await handleListCoupons(req, res)
    }
    if (path === '/api/coupons' && method === 'POST') {
      return await handleCreateCoupon(req, res)
    }
    if (path === '/api/coupons/validate' && method === 'POST') {
      return await handleValidateCoupon(req, res)
    }
    if (path === '/api/coupons/eligible' && method === 'GET') {
      return await handleGetEligibleCustomerCoupons(req, res)
    }
    if (path === '/api/coupons/checkout' && method === 'POST') {
      return await handleCheckoutWithCoupon(req, res)
    }
    if (path === '/api/coupons/redemptions' && method === 'GET') {
      return await handleListCouponRedemptions(req, res)
    }
    if (path === '/api/coupons/audit-logs' && method === 'GET') {
      return await handleListCouponAuditLogs(req, res)
    }
    const reinstateMatch = path.match(/^\/api\/coupons\/redemptions\/([^/]+)\/reinstate$/)
    if (reinstateMatch && method === 'POST') {
      return await handleReinstateCouponRedemption(req, res, decodeURIComponent(reinstateMatch[1]))
    }
    const cpnMatch = path.match(/^\/api\/coupons\/([^/]+)$/)
    if (cpnMatch && (method === 'PATCH' || method === 'PUT')) {
      return await handleUpdateCoupon(req, res, decodeURIComponent(cpnMatch[1]))
    }

    // Public Coupon Pass lookup (for QR scan links on customer phones)
    const pubCpnMatch = path.match(/^\/api\/public\/coupon\/([^/]+)$/)
    if (pubCpnMatch && method === 'GET') {
      return await handlePublicGetCoupon(req, res, decodeURIComponent(pubCpnMatch[1]))
    }

    return res.json(404, { success: false, error: `API route not found: ${method} ${path}` })
  } catch (err: any) {
    return res.json(500, {
      success: false,
      error: err?.message || 'Internal server error',
    })
  }
}
