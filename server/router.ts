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
  handleAssignReward,
  handleCreateCampaign,
  handleCreateInfluencer,
  handleGenerateRewards,
  handleGetDashboardAndAnalytics,
  handleListAuditLogs,
  handleListCampaigns,
  handleListInfluencers,
  handleListRedemptions,
  handleListRewards,
  handlePosRedeemAndCheckout,
  handlePosReleaseReward,
  handlePosReserveReward,
  handlePosRevalidateReward,
  handlePublicClaimPromo,
  handlePublicClaimReward,
  handlePublicDynamicQr,
  handlePublicGetClaim,
  handlePublicGetPromo,
  handleRegenerateRewardLink,
  handleReissueReward,
  handleRevokeReward,
  handleUpdateCampaign,
  handleUpdateInfluencer,
} from './handlers/rewardHandlers.ts'

export async function routeApiRequest(req: ApiRequest, res: ApiResponse) {
  // CORS headers allow both Web origin and packaged Electron file:// renderer to reach /api/*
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

    // Staff Authentication & RBAC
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

    // POS Sync & Persistence
    if (path === '/api/pos/sync' && method === 'GET') {
      return await handlePosSync(req, res)
    }
    if (path === '/api/pos/entity' && method === 'POST') {
      return await handlePosSaveEntity(req, res)
    }

    // Public Customer Reward Web Page Endpoints
    if (path === '/api/rewards/public/claim' && method === 'GET') {
      return await handlePublicGetClaim(req, res)
    }
    if (path === '/api/rewards/public/claim' && method === 'POST') {
      return await handlePublicClaimReward(req, res)
    }
    if (path === '/api/rewards/public/qr' && method === 'POST') {
      return await handlePublicDynamicQr(req, res)
    }
    if (path === '/api/rewards/public/promo' && method === 'GET') {
      return await handlePublicGetPromo(req, res)
    }
    if (path === '/api/rewards/public/promo/claim' && method === 'POST') {
      return await handlePublicClaimPromo(req, res)
    }

    // Influencer Management Endpoints
    if (path === '/api/rewards/influencers' && method === 'GET') {
      return await handleListInfluencers(req, res)
    }
    if (path === '/api/rewards/influencers' && method === 'POST') {
      return await handleCreateInfluencer(req, res)
    }
    const infMatch = path.match(/^\/api\/rewards\/influencers\/([^/]+)$/)
    if (infMatch && (method === 'PATCH' || method === 'PUT')) {
      return await handleUpdateInfluencer(req, res, decodeURIComponent(infMatch[1]))
    }

    // POS Billing QR Redemption Endpoints
    if (path === '/api/rewards/pos/reserve' && method === 'POST') {
      return await handlePosReserveReward(req, res)
    }
    if (path === '/api/rewards/pos/revalidate' && method === 'POST') {
      return await handlePosRevalidateReward(req, res)
    }
    if (path === '/api/rewards/pos/release' && method === 'POST') {
      return await handlePosReleaseReward(req, res)
    }
    if (path === '/api/rewards/pos/redeem' && method === 'POST') {
      return await handlePosRedeemAndCheckout(req, res)
    }

    // Management Dashboard, Campaigns, Coupons, Redemptions & Audit Logs
    if (path === '/api/rewards/dashboard' && method === 'GET') {
      return await handleGetDashboardAndAnalytics(req, res)
    }
    if (path === '/api/rewards/campaigns' && method === 'GET') {
      return await handleListCampaigns(req, res)
    }
    if (path === '/api/rewards/campaigns' && method === 'POST') {
      return await handleCreateCampaign(req, res)
    }

    const cmpMatch = path.match(/^\/api\/rewards\/campaigns\/([^/]+)$/)
    if (cmpMatch && (method === 'PATCH' || method === 'PUT')) {
      return await handleUpdateCampaign(req, res, decodeURIComponent(cmpMatch[1]))
    }

    if (path === '/api/rewards/coupons' && method === 'GET') {
      return await handleListRewards(req, res)
    }
    if (path === '/api/rewards/coupons/generate' && method === 'POST') {
      return await handleGenerateRewards(req, res)
    }

    const assignMatch = path.match(/^\/api\/rewards\/coupons\/([^/]+)\/assign$/)
    if (assignMatch && method === 'POST') {
      return await handleAssignReward(req, res, decodeURIComponent(assignMatch[1]))
    }

    const regenMatch = path.match(/^\/api\/rewards\/coupons\/([^/]+)\/regenerate-link$/)
    if (regenMatch && method === 'POST') {
      return await handleRegenerateRewardLink(req, res, decodeURIComponent(regenMatch[1]))
    }

    const revokeMatch = path.match(/^\/api\/rewards\/coupons\/([^/]+)\/revoke$/)
    if (revokeMatch && method === 'POST') {
      return await handleRevokeReward(req, res, decodeURIComponent(revokeMatch[1]))
    }

    const reissueMatch = path.match(/^\/api\/rewards\/coupons\/([^/]+)\/reissue$/)
    if (reissueMatch && method === 'POST') {
      return await handleReissueReward(req, res, decodeURIComponent(reissueMatch[1]))
    }

    if (path === '/api/rewards/redemptions' && method === 'GET') {
      return await handleListRedemptions(req, res)
    }
    if (path === '/api/rewards/audit-logs' && method === 'GET') {
      return await handleListAuditLogs(req, res)
    }

    return res.json(404, { success: false, error: `API route not found: ${method} ${path}` })
  } catch (err: any) {
    return res.json(500, {
      success: false,
      error: err?.message || 'Internal server error',
    })
  }
}
