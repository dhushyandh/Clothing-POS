import React, { useCallback, useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  Filter,
  Share2,
  Link2,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import alanLogoWhite from '../assets/alan-logo-white.png'
import { rewardsApi } from '../services/api/apiClient'
import { useAuthStore } from '../stores/authStore'
import { usePosStore } from '../stores/posStore'

type TabId = 'overview' | 'influencers' | 'campaigns' | 'rewards' | 'redemptions' | 'audit' | 'analytics'

interface GeneratedRewardBundle {
  id: string
  rewardCode: string
  campaignId: string
  campaignName: string
  holderName: string
  holderPhoneMasked: string
  instagramUsername: string
  discountLabel: string
  claimExpiresAt: string
  redeemExpiresAt: string
  claimUrl: string
  dmMessage: string
}

const CAMPAIGN_TYPES = [
  { value: 'instagram_giveaway', label: 'Instagram Giveaway' },
  { value: 'influencer_promo', label: 'Influencer Promotion' },
  { value: 'festival_offer', label: 'Festival Offer' },
  { value: 'customer_reward', label: 'Customer Reward' },
  { value: 'anniversary', label: 'Anniversary Campaign' },
  { value: 'exclusive_coupon', label: 'Exclusive Coupon' },
]

function formatCurrency(val: number): string {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function getStatusPill(status: string): string {
  switch (status) {
    case 'active':
    case 'available':
    case 'claimed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'issued':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'reserved':
      return 'bg-sky-50 text-sky-700 border-sky-200'
    case 'redeemed':
      return 'bg-slate-900 text-[#E8C99B] border-slate-800'
    case 'paused':
    case 'draft':
      return 'bg-slate-100 text-slate-600 border-slate-200'
    case 'expired':
    case 'ended':
      return 'bg-rose-50 text-rose-700 border-rose-200'
    case 'revoked':
      return 'bg-red-100 text-red-800 border-red-300'
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200'
  }
}

async function downloadAlanRewardCardPng(item: GeneratedRewardBundle) {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 540
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Background luxury ALAN charcoal-black canvas
  ctx.fillStyle = '#0D0B0A'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Outer champagne-gold border
  ctx.strokeStyle = '#C89B62'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48)

  ctx.strokeStyle = '#382D24'
  ctx.lineWidth = 1.5
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72)

  // Try drawing white ALAN deer logo
  try {
    const img = new Image()
    img.src = alanLogoWhite
    await new Promise<void>((resolve) => {
      img.onload = () => resolve()
      img.onerror = () => resolve()
    })
    if (img.naturalWidth > 0) {
      ctx.drawImage(img, 64, 58, 92, 92)
    }
  } catch {
    // ignore logo load issues
  }

  ctx.fillStyle = '#C89B62'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText('ALAN • EXCLUSIVE PRIVILEGE PASS', 176, 94)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText(item.campaignName.slice(0, 38), 176, 134)

  // Discount showcase panel
  ctx.fillStyle = '#181310'
  ctx.fillRect(64, 184, canvas.width - 128, 150)
  ctx.strokeStyle = '#534131'
  ctx.strokeRect(64, 184, canvas.width - 128, 150)

  ctx.fillStyle = '#E8C99B'
  ctx.font = 'bold 58px sans-serif'
  ctx.fillText(item.discountLabel, 96, 268)

  ctx.fillStyle = '#B8AFA6'
  ctx.font = '18px sans-serif'
  ctx.fillText(`Issued To: ${item.holderName} (${item.holderPhoneMasked})`, 96, 308)

  // Metadata footer
  ctx.fillStyle = '#E8C99B'
  ctx.font = 'bold 20px monospace'
  ctx.fillText(`REF: ${item.rewardCode}`, 64, 404)

  const expStr = new Date(item.redeemExpiresAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '18px sans-serif'
  ctx.fillText(`Valid Until: ${expStr}  •  Single In-Store Redemption`, 64, 442)

  ctx.fillStyle = '#8C8278'
  ctx.font = '14px sans-serif'
  ctx.fillText('Open your private ALAN pass link at billing to display the live 60-second dynamic QR code.', 64, 480)

  const link = document.createElement('a')
  link.download = `${item.rewardCode}-ALAN-Reward.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}

async function downloadInfluencerPosterPng(inf: {
  name: string
  instagramHandle: string
  promoUrl: string
  promoSlug: string
  discountPercent: number
}) {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 960
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#0B0908'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = '#C89B62'
  ctx.lineWidth = 5
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56)

  try {
    const img = new Image()
    img.src = alanLogoWhite
    await new Promise<void>((r) => {
      img.onload = () => r()
      img.onerror = () => r()
    })
    if (img.naturalWidth > 0) {
      ctx.drawImage(img, 300, 62, 120, 120)
    }
  } catch {
    // ignore
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = '#C89B62'
  ctx.font = 'bold 20px sans-serif'
  ctx.fillText('ALAN EXCLUSIVE REEL OFFER', 360, 224)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 54px sans-serif'
  ctx.fillText(`${inf.discountPercent}% OFF`, 360, 294)

  ctx.fillStyle = '#E8C99B'
  ctx.font = 'bold 24px sans-serif'
  ctx.fillText(`${inf.name} ${inf.instagramHandle ? `(${inf.instagramHandle})` : ''}`, 360, 342)

  // Draw crisp white QR block in center
  const qrUrl = await QRCode.toDataURL(inf.promoUrl, { width: 380, margin: 2 })
  const qrImg = new Image()
  qrImg.src = qrUrl
  await new Promise<void>((r) => {
    qrImg.onload = () => r()
    qrImg.onerror = () => r()
  })
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(160, 386, 400, 400)
  ctx.drawImage(qrImg, 170, 396, 380, 380)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('Scan to Claim Your ALAN Pass', 360, 842)

  ctx.fillStyle = '#9CA3AF'
  ctx.font = '16px sans-serif'
  ctx.fillText('Single-use per mobile number • Valid In-Store at ALAN', 360, 878)

  const a = document.createElement('a')
  a.download = `${inf.promoSlug}-ALAN-Reel-QR.png`
  a.href = canvas.toDataURL('image/png')
  a.click()
}

export const QrRewardsPage: React.FC = () => {
  const { currentUser, serverAuthenticated } = useAuthStore()
  const { products, categories, customers } = usePosStore()
  const isAdmin = currentUser?.role === 'Admin'

  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [loading, setLoading] = useState(true)

  // Server data states
  const [kpis, setKpis] = useState<any>(null)
  const [campaignPerf, setCampaignPerf] = useState<any[]>([])
  const [influencerPerf, setInfluencerPerf] = useState<any[]>([])
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [influencers, setInfluencers] = useState<any[]>([])
  const [infQrThumbs, setInfQrThumbs] = useState<Record<string, string>>({})
  const [rewards, setRewards] = useState<any[]>([])
  const [redemptions, setRedemptions] = useState<any[]>([])
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [showAdvancedCampaign, setShowAdvancedCampaign] = useState(false)
  const [infForm, setInfForm] = useState({
    name: '',
    instagramHandle: '',
    discountPercent: 10,
    maxRewards: 50,
  })

  // Filters
  const [rewardCampaignFilter, setRewardCampaignFilter] = useState('')
  const [rewardStatusFilter, setRewardStatusFilter] = useState('')
  const [rewardSearch, setRewardSearch] = useState('')
  const [redemptionSearch, setRedemptionSearch] = useState('')
  const [auditSeverity, setAuditSeverity] = useState('')
  const [analyticsCampaignFilter, setAnalyticsCampaignFilter] = useState('')
  const [analyticsFromDate, setAnalyticsFromDate] = useState('')
  const [analyticsToDate, setAnalyticsToDate] = useState('')

  // Modals
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<any | null>(null)
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false)
  const [generatedBundle, setGeneratedBundle] = useState<GeneratedRewardBundle[]>([])
  const [assigningReward, setAssigningReward] = useState<any | null>(null)
  const [reissuingReward, setReissuingReward] = useState<any | null>(null)
  const [revokingReward, setRevokingReward] = useState<any | null>(null)

  // Campaign Form State (Defaults match specification)
  const [campForm, setCampForm] = useState({
    name: '',
    description: '',
    campaignType: 'instagram_giveaway',
    bannerUrl: '',
    instagramReelUrl: '',
    influencerName: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    maxDiscountRupees: '',
    minPurchaseRupees: 0,
    maxRewards: 100,
    defaultRewardValidityDays: 7,
    allowStacking: false,
    transferable: false,
    eligibleCategoryIds: [] as string[],
    eligibleProductIds: [] as string[],
    termsAndConditions:
      'Valid for single in-store redemption at ALAN. Non-transferable. Discount stacking disabled.',
    status: 'active',
    startsAt: new Date().toISOString().slice(0, 10),
    endsAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  })

  // Generate Reward Form State
  const [genForm, setGenForm] = useState({
    campaignId: '',
    mode: 'single' as 'single' | 'bulk',
    selectedCustomerId: '',
    holderName: '',
    phone: '',
    instagramUsername: '',
    autoCreateCustomer: true,
    count: 5,
    validityDays: '',
    notes: '',
  })

  // Assign Winner Form
  const [assignForm, setAssignForm] = useState({
    customerId: '',
    holderName: '',
    phone: '',
    instagramUsername: '',
    createCustomerIfMissing: true,
  })

  const [actionReason, setActionReason] = useState('')
  const [reissueExtendDays, setReissueExtendDays] = useState(7)
  const [submitting, setSubmitting] = useState(false)

  const loadAllData = useCallback(async () => {
    if (!serverAuthenticated) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [dashRes, campRes, rwRes, rdmRes, infRes] = await Promise.all([
        rewardsApi.getDashboard({
          campaignId: analyticsCampaignFilter || undefined,
          fromDate: analyticsFromDate || undefined,
          toDate: analyticsToDate || undefined,
        }),
        rewardsApi.listCampaigns(),
        rewardsApi.listRewards({
          campaignId: rewardCampaignFilter || undefined,
          status: rewardStatusFilter || undefined,
          search: rewardSearch || undefined,
        }),
        rewardsApi.listRedemptions({
          search: redemptionSearch || undefined,
        }),
        rewardsApi.listInfluencers(),
      ])

      if (dashRes?.success) {
        setKpis(dashRes.kpis)
        setCampaignPerf(dashRes.campaignPerformance || [])
        setInfluencerPerf(dashRes.influencerPerformance || [])
      }
      if (campRes?.success) {
        setCampaigns(campRes.campaigns || [])
      }
      if (infRes?.success) {
        const list = infRes.influencers || []
        setInfluencers(list)
        const qrMap: Record<string, string> = {}
        for (const item of list) {
          try {
            qrMap[item.id] = await QRCode.toDataURL(item.promoUrl, { width: 140, margin: 1 })
          } catch {
            // ignore
          }
        }
        setInfQrThumbs(qrMap)
      }
      if (rwRes?.success) {
        setRewards(rwRes.rewards || [])
      }
      if (rdmRes?.success) {
        setRedemptions(rdmRes.redemptions || [])
      }

      if (isAdmin) {
        const auditRes = await rewardsApi.listAuditLogs({
          severity: auditSeverity || undefined,
        })
        if (auditRes?.success) {
          setAuditLogs(auditRes.logs || [])
        }
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load QR Rewards data')
    } finally {
      setLoading(false)
    }
  }, [
    serverAuthenticated,
    isAdmin,
    analyticsCampaignFilter,
    analyticsFromDate,
    analyticsToDate,
    rewardCampaignFilter,
    rewardStatusFilter,
    rewardSearch,
    redemptionSearch,
    auditSeverity,
  ])

  useEffect(() => {
    loadAllData()
  }, [loadAllData])

  const openCreateCampaign = () => {
    setEditingCampaign(null)
    setShowAdvancedCampaign(false)
    setCampForm({
      name: '',
      description: '',
      campaignType: 'instagram_giveaway',
      bannerUrl: '',
      instagramReelUrl: '',
      influencerName: '',
      discountType: 'percentage',
      discountValue: 10,
      maxDiscountRupees: '',
      minPurchaseRupees: 0,
      maxRewards: 100,
      defaultRewardValidityDays: 7,
      allowStacking: false,
      transferable: false,
      eligibleCategoryIds: [],
      eligibleProductIds: [],
      termsAndConditions:
        'Valid for single in-store redemption at ALAN. Non-transferable. Discount stacking disabled.',
      status: 'active',
      startsAt: new Date().toISOString().slice(0, 10),
      endsAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    })
    setIsCampaignModalOpen(true)
  }

  const openEditCampaign = (c: any) => {
    setEditingCampaign(c)
    setCampForm({
      name: c.name,
      description: c.description || '',
      campaignType: c.campaignType || 'instagram_giveaway',
      bannerUrl: c.bannerUrl || '',
      instagramReelUrl: c.instagramReelUrl || '',
      influencerName: c.influencerName || '',
      discountType: c.discountType,
      discountValue: c.discountType === 'percentage' ? c.discountValue / 100 : c.discountValue / 100,
      maxDiscountRupees: c.maxDiscountRupees !== null ? String(c.maxDiscountRupees) : '',
      minPurchaseRupees: Number(c.minPurchaseRupees || 0),
      maxRewards: Number(c.maxRewards || 100),
      defaultRewardValidityDays: Number(c.defaultRewardValidityDays || 7),
      allowStacking: Boolean(c.allowStacking),
      transferable: Boolean(c.transferable),
      eligibleCategoryIds: c.eligibleCategoryIds || [],
      eligibleProductIds: c.eligibleProductIds || [],
      termsAndConditions: c.termsAndConditions || '',
      status: c.status,
      startsAt: c.startsAt ? new Date(c.startsAt).toISOString().slice(0, 10) : '',
      endsAt: c.endsAt ? new Date(c.endsAt).toISOString().slice(0, 10) : '',
    })
    setIsCampaignModalOpen(true)
  }

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const payload = {
        ...campForm,
        maxDiscountRupees: campForm.maxDiscountRupees === '' ? null : Number(campForm.maxDiscountRupees),
        startsAt: new Date(`${campForm.startsAt}T00:00:00Z`).toISOString(),
        endsAt: new Date(`${campForm.endsAt}T23:59:59Z`).toISOString(),
      }
      const res = editingCampaign
        ? await rewardsApi.updateCampaign(editingCampaign.id, payload)
        : await rewardsApi.createCampaign(payload)

      if (res?.success) {
        toast.success(editingCampaign ? 'Campaign updated' : 'Campaign created cleanly')
        setIsCampaignModalOpen(false)
        await loadAllData()
      } else {
        toast.error(res?.error || 'Failed to save campaign')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenGenerateModal = (presetCampaignId?: string) => {
    const activeFirst = campaigns.find((c) => c.status === 'active') || campaigns[0]
    setGenForm({
      campaignId: presetCampaignId || activeFirst?.id || '',
      mode: 'single',
      selectedCustomerId: '',
      holderName: '',
      phone: '',
      instagramUsername: '',
      autoCreateCustomer: true,
      count: 5,
      validityDays: '',
      notes: '',
    })
    setIsGenerateModalOpen(true)
  }

  const handleGenerateRewards = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!genForm.campaignId) {
      toast.error('Please select a campaign first.')
      return
    }
    setSubmitting(true)
    try {
      const payload: any = {
        campaignId: genForm.campaignId,
        validityDays: genForm.validityDays ? Number(genForm.validityDays) : undefined,
        autoCreateCustomer: genForm.autoCreateCustomer,
        notes: genForm.notes || undefined,
      }

      if (genForm.mode === 'single') {
        if (!genForm.holderName.trim()) {
          toast.error('Winner / Customer name is required for individual reward generation.')
          setSubmitting(false)
          return
        }
        payload.holders = [
          {
            customerId: genForm.selectedCustomerId || undefined,
            holderName: genForm.holderName.trim(),
            phone: genForm.phone.trim() || undefined,
            instagramUsername: genForm.instagramUsername.trim() || undefined,
            notes: genForm.notes || undefined,
          },
        ]
      } else {
        payload.count = Math.max(1, Math.min(200, Number(genForm.count || 1)))
      }

      const res = await rewardsApi.generateRewards(payload)
      if (res?.success && Array.isArray(res.rewards)) {
        setGeneratedBundle(res.rewards)
        setIsGenerateModalOpen(false)
        toast.success(`Generated ${res.rewards.length} private ALAN reward pass(es)`)
        await loadAllData()
      } else {
        toast.error(res?.error || 'Reward generation failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegenerateLink = async (reward: any) => {
    setSubmitting(true)
    try {
      const res = await rewardsApi.regenerateRewardLink(reward.id)
      if (res?.success && res.claimUrl) {
        setGeneratedBundle([
          {
            id: reward.id,
            rewardCode: res.rewardCode || reward.rewardCode,
            campaignId: reward.campaignId,
            campaignName: reward.campaignName,
            holderName: reward.holderName,
            holderPhoneMasked: reward.holderPhoneMasked,
            instagramUsername: reward.instagramUsername ? `@${reward.instagramUsername}` : '',
            discountLabel: reward.discountLabel,
            claimExpiresAt: reward.claimExpiresAt,
            redeemExpiresAt: reward.redeemExpiresAt,
            claimUrl: res.claimUrl,
            dmMessage: res.dmMessage,
          },
        ])
        toast.success('Previous private link invalidated. Fresh claim link generated.')
        await loadAllData()
      } else {
        toast.error(res?.error || 'Failed to regenerate claim link')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmAssign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assigningReward || submitting) return
    setSubmitting(true)
    try {
      const res = await rewardsApi.assignReward(assigningReward.id, assignForm)
      if (res?.success) {
        toast.success('Winner assigned to reward pass')
        setAssigningReward(null)
        await loadAllData()
      } else {
        toast.error(res?.error || 'Assignment failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmRevoke = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!revokingReward || submitting) return
    setSubmitting(true)
    try {
      const res = await rewardsApi.revokeReward(revokingReward.id, actionReason || 'Revoked by administrator')
      if (res?.success) {
        toast.success(`Revoked ${revokingReward.rewardCode}`)
        setRevokingReward(null)
        setActionReason('')
        await loadAllData()
      } else {
        toast.error(res?.error || 'Revoke failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmReissue = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reissuingReward || submitting) return
    setSubmitting(true)
    try {
      const res = await rewardsApi.reissueReward(reissuingReward.id, actionReason, reissueExtendDays)
      if (res?.success && res.reissued) {
        setGeneratedBundle([
          {
            id: res.reissued.id,
            rewardCode: res.reissued.rewardCode,
            campaignId: reissuingReward.campaignId,
            campaignName: reissuingReward.campaignName,
            holderName: reissuingReward.holderName,
            holderPhoneMasked: reissuingReward.holderPhoneMasked,
            instagramUsername: reissuingReward.instagramUsername ? `@${reissuingReward.instagramUsername}` : '',
            discountLabel: reissuingReward.discountLabel,
            claimExpiresAt: res.reissued.expiresAt,
            redeemExpiresAt: res.reissued.expiresAt,
            claimUrl: res.reissued.claimUrl,
            dmMessage: res.reissued.dmMessage,
          },
        ])
        toast.success(`Issued replacement pass ${res.reissued.rewardCode} with full audit trail`)
        setReissuingReward(null)
        setActionReason('')
        await loadAllData()
      } else {
        toast.error(res?.error || 'Reissue failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleExportAnalyticsCsv = () => {
    const rows = [
      [
        'Campaign Code',
        'Campaign Name',
        'Type',
        'Influencer',
        'Status',
        'Issued',
        'Claimed',
        'Redeemed',
        'Expired',
        'Revoked',
        'Conversion %',
        'Revenue (INR)',
        'Discounts (INR)',
      ],
      ...campaignPerf.map((c) => [
        c.code,
        c.name,
        c.campaignType,
        c.influencerName,
        c.status,
        c.issuedCount,
        c.claimedCount,
        c.redeemedCount,
        c.expiredCount,
        c.revokedCount,
        c.conversionRate,
        c.revenueRupees,
        c.discountRupees,
      ]),
    ]
    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ALAN-QR-Rewards-Analytics-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleAddInfluencer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!infForm.name.trim() || submitting) return
    setSubmitting(true)
    try {
      const res = await rewardsApi.createInfluencer({
        name: infForm.name.trim(),
        instagramHandle: infForm.instagramHandle.trim() || undefined,
        discountPercent: Math.min(100, Math.max(1, Number(infForm.discountPercent || 10))),
        maxRewards: Math.max(1, Number(infForm.maxRewards || 50)),
      })
      if (res?.success) {
        toast.success(`Added ${infForm.name.trim()} & generated Reel Promo QR`)
        setInfForm({ name: '', instagramHandle: '', discountPercent: 10, maxRewards: 50 })
        await loadAllData()
      } else {
        toast.error(res?.error || 'Failed to add influencer')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleInfluencerStatus = async (inf: any) => {
    const nextStatus = inf.status === 'active' ? 'paused' : 'active'
    const res = await rewardsApi.updateInfluencer(inf.id, { status: nextStatus })
    if (res?.success) {
      toast.success(`${inf.name} promo is now ${nextStatus}`)
      await loadAllData()
    } else {
      toast.error(res?.error || 'Failed to update status')
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied to clipboard`)
  }

  const kpiCards = useMemo(() => {
    const k = kpis || {}
    return [
      { label: 'Total Campaigns', value: k.totalCampaigns ?? 0, sub: `${k.activeCampaigns ?? 0} active` },
      { label: 'Rewards Generated', value: k.totalRewardsGenerated ?? 0, sub: 'All issued passes' },
      { label: 'Claimed Rewards', value: k.claimedRewards ?? 0, sub: 'Link activated' },
      { label: 'Unclaimed Rewards', value: k.unclaimedRewards ?? 0, sub: 'Awaiting winner tap' },
      { label: 'Available to Redeem', value: k.availableRewards ?? 0, sub: 'Ready in-store' },
      { label: 'Redeemed Rewards', value: k.redeemedRewards ?? 0, sub: `${k.redemptionConversionRate ?? 0}% conv.` },
      { label: 'Expired Rewards', value: k.expiredRewards ?? 0, sub: `${k.expiredRewardRate ?? 0}% expired` },
      { label: 'Revoked Rewards', value: k.revokedRewards ?? 0, sub: 'Admin cancelled' },
      { label: 'Discounts Provided', value: formatCurrency(k.totalDiscountsProvidedRupees ?? 0), sub: 'Actual savings' },
      { label: 'Campaign Revenue', value: formatCurrency(k.revenueGeneratedRupees ?? 0), sub: `Avg ${formatCurrency(k.averageBillValueRupees ?? 0)}` },
      { label: 'Conversion Rate', value: `${k.redemptionConversionRate ?? 0}%`, sub: `${k.uniqueCustomersParticipated ?? 0} customers` },
    ]
  }, [kpis])

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1720px] mx-auto">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#111827] text-[#E8C99B] flex items-center justify-center border border-[#2D3848]">
              <QrCode className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
                QR Rewards & Campaigns
              </h2>
              <p className="text-xs text-slate-500">
                ALAN Instagram promotions, influencer giveaways, dynamic QR passes, and redemption audit controls
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => handleOpenGenerateModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#C89B62] bg-[#FAF6EE] hover:bg-[#F5ECD9] text-[#6E4E21] text-xs font-bold cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5" />
                Generate Rewards
              </button>
              <button
                type="button"
                onClick={openCreateCampaign}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-[#E8C99B] text-xs font-bold shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Campaign
              </button>
            </>
          )}
        </div>
      </div>

      {/* Server Auth Requirement Banner if offline */}
      {!serverAuthenticated && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-xs text-amber-900">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Online Server Session Required:</strong> Sign in with your staff email and password/PIN when connected to load and manage live Neon PostgreSQL reward campaigns.
          </div>
        </div>
      )}

      {/* One-time Newly Issued Links / Instagram DM Copy Drawer */}
      {generatedBundle.length > 0 && (
        <div className="bg-[#161210] text-white border border-[#C89B62]/50 rounded-2xl p-5 space-y-4 shadow-lg">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#C89B62] font-bold">
                One-Time Private Link Vault
              </span>
              <h3 className="text-base font-bold text-white mt-0.5">
                {generatedBundle.length} Private ALAN Reward Pass{generatedBundle.length > 1 ? 'es' : ''} Ready to Share
              </h3>
              <p className="text-xs text-[#A89F95] mt-0.5">
                Claim tokens are stored only as cryptographic SHA-256 hashes in the database. Copy links or Instagram DM messages now (you can also regenerate an unused link later).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGeneratedBundle([])}
              className="p-1.5 rounded-lg text-[#A89F95] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
            {generatedBundle.map((item) => (
              <div
                key={item.id}
                className="bg-[#1F1A16] border border-[#382D24] rounded-xl p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">{item.holderName}</div>
                    <div className="text-[11px] text-[#C89B62] font-mono">
                      {item.rewardCode} • {item.discountLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadAlanRewardCardPng(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2C241E] hover:bg-[#3A2F27] text-[#E8C99B] text-[11px] font-semibold cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Card PNG
                  </button>
                </div>

                <div className="flex items-center gap-2 bg-[#120F0D] border border-[#2C241E] rounded-lg px-2.5 py-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#C89B62] shrink-0" />
                  <input
                    readOnly
                    value={item.claimUrl}
                    className="bg-transparent text-[11px] font-mono text-slate-300 w-full outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.claimUrl, 'Private claim link')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C89B62] hover:bg-[#D6AA72] text-[#0A0908] font-bold text-[11px] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy Claim Link
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.dmMessage, 'Instagram DM message')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-[11px] cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    Copy Instagram DM
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Sparkles },
            { id: 'influencers', label: 'Influencers & Reel QR', icon: UserPlus },
            { id: 'campaigns', label: 'Campaigns', icon: Share2 },
            { id: 'rewards', label: 'Rewards & Winners', icon: Ticket },
            { id: 'redemptions', label: 'Redemption History', icon: CheckCircle2 },
            ...(isAdmin ? [{ id: 'audit', label: 'Fraud & Audit Logs', icon: ShieldAlert }] : []),
            { id: 'analytics', label: 'Campaign Analytics', icon: BarChart3 },
          ] as { id: TabId; label: string; icon: any }[]
        ).map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#111827] text-[#E8C99B] shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {kpiCards.map((card) => (
              <div
                key={card.label}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between"
              >
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  {card.label}
                </span>
                <div className="text-xl font-extrabold text-[#111827] mt-1.5">{card.value}</div>
                <span className="text-[11px] text-slate-500 mt-1">{card.sub}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Active Campaigns Snapshot */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">Active & Recent Campaigns</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('campaigns')}
                  className="text-xs font-semibold text-[#8A652F] hover:underline cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              {campaigns.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No reward campaigns created yet. Create an ALAN Instagram giveaway or influencer campaign to begin.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {campaigns.slice(0, 5).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/70"
                    >
                      <div>
                        <div className="font-bold text-xs text-[#111827] flex items-center gap-2">
                          {c.name}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] border ${getStatusPill(c.status)}`}>
                            {c.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.discountLabel} • {c.influencerName || 'Direct'} • {c.redeemedCount}/{c.issuedCount} redeemed
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleOpenGenerateModal(c.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#111827] text-[#E8C99B] text-[11px] font-bold cursor-pointer"
                        >
                          Issue Pass
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Redemptions Snapshot */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111827]">Latest Store Redemptions</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('redemptions')}
                  className="text-xs font-semibold text-[#8A652F] hover:underline cursor-pointer"
                >
                  View Ledger
                </button>
              </div>
              {redemptions.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No reward redemptions recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {redemptions.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/70"
                    >
                      <div>
                        <div className="font-bold text-xs text-[#111827]">
                          {r.customerName} • <span className="font-mono text-[#8A652F]">{r.invoiceNo}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {r.rewardCode} ({r.campaignName}) • Cashier: {r.cashierName}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-emerald-700">
                          -{formatCurrency(r.discountAppliedRupees)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Bill {formatCurrency(r.billFinalTotalRupees)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2A: SIMPLE INFLUENCERS & REEL QR */}
      {activeTab === 'influencers' && (
        <div className="space-y-5">
          {isAdmin && (
            <form
              onSubmit={handleAddInfluencer}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 text-xs"
            >
              <div>
                <h3 className="text-sm font-extrabold text-[#111827]">
                  Quick Add Influencer & Reel QR (Simple 3-Step Setup)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Creates a trackable Reel Promo QR automatically. Followers enter only Name + Mobile (1 pass per mobile) to get their live store QR.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Influencer Name *</label>
                  <input
                    required
                    value={infForm.name}
                    onChange={(e) => setInfForm({ ...infForm, name: e.target.value })}
                    placeholder="e.g. Rahul Style"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Instagram Handle</label>
                  <input
                    value={infForm.instagramHandle}
                    onChange={(e) => setInfForm({ ...infForm, instagramHandle: e.target.value })}
                    placeholder="@rahul_style (optional)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Discount % (1–100) *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={infForm.discountPercent}
                    onChange={(e) => setInfForm({ ...infForm, discountPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Max Passes Cap</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={infForm.maxRewards}
                    onChange={(e) => setInfForm({ ...infForm, maxRewards: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="py-2.5 px-4 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{submitting ? 'Adding...' : 'Add & Get QR'}</span>
                </button>
              </div>
            </form>
          )}

          {influencers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              No influencers added yet. Add an influencer above in 10 seconds to get their Reel QR code!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {influencers.map((inf) => (
                <div
                  key={inf.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-extrabold text-[#111827]">{inf.name}</h4>
                      <div className="text-xs text-slate-500">
                        {inf.instagramHandle || 'Direct Partner'} •{' '}
                        <span className="font-bold text-[#8A652F]">{inf.discountPercent}% OFF</span>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusPill(inf.status)}`}>
                      {inf.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 bg-slate-50 border border-slate-100 rounded-xl p-3">
                    {infQrThumbs[inf.id] ? (
                      <img
                        src={infQrThumbs[inf.id]}
                        alt={`${inf.name} Reel QR`}
                        className="w-24 h-24 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                      />
                    ) : null}
                    <div className="space-y-1.5 text-xs min-w-0 flex-1">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Claimed:</span>
                        <span className="font-mono font-bold text-slate-900">
                          {inf.issuedCount} / {inf.maxRewards}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Redeemed:</span>
                        <span className="font-mono font-bold text-emerald-700">{inf.redeemedCount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Revenue:</span>
                        <span className="font-mono font-bold text-[#111827]">
                          {formatCurrency(inf.revenueRupees)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => downloadInfluencerPosterPng(inf)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-[#E8C99B] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Reel QR Poster
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(inf.promoUrl, 'Influencer Reel Link')}
                      className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Link
                    </button>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleOpenGenerateModal(inf.campaignId)}
                        className="font-bold text-[#8A652F] hover:underline cursor-pointer"
                      >
                        + Issue Manual Winner Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleInfluencerStatus(inf)}
                        className="font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {inf.status === 'active' ? 'Pause Offer' : 'Resume Offer'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CAMPAIGNS */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border border-[#2C241E]">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#E8C99B] shrink-0" />
              <div>
                <span className="font-bold text-[#E8C99B]">Security Isolation Rule:</span> Public Instagram Reel campaign promos never expose redeemable reward tokens. Each winner must receive an individually generated private claim link.
              </div>
            </div>
          </div>

          {campaigns.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              No campaigns found. Click &ldquo;Create Campaign&rdquo; to launch your first ALAN social campaign.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {campaigns.map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                          {c.code} • {CAMPAIGN_TYPES.find((t) => t.value === c.campaignType)?.label || c.campaignType}
                        </span>
                        <h3 className="text-base font-extrabold text-[#111827] mt-0.5">{c.name}</h3>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusPill(c.status)}`}>
                        {c.status}
                      </span>
                    </div>

                    {c.description && <p className="text-xs text-slate-600 line-clamp-2">{c.description}</p>}

                    <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-3 text-xs border border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Reward Benefit</span>
                        <span className="font-bold text-[#8A652F]">{c.discountLabel}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Influencer</span>
                        <span className="font-semibold text-slate-800">{c.influencerName || 'ALAN In-House'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Issued / Cap</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {c.issuedCount} / {c.maxRewards}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Redeemed</span>
                        <span className="font-mono font-semibold text-emerald-700">
                          {c.redeemedCount} ({c.claimedCount} claimed)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-600">
                      <span className="px-2 py-0.5 rounded bg-slate-100">
                        Validity: {c.defaultRewardValidityDays}d
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100">
                        Min Purchase: {formatCurrency(c.minPurchaseRupees)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100">
                        {c.allowStacking ? 'Stackable' : 'No Stacking'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100">In-Store Only</span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleOpenGenerateModal(c.id)}
                        className="flex-1 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-[#E8C99B] text-xs font-bold cursor-pointer"
                      >
                        Generate Passes
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditCampaign(c)}
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REWARDS & WINNERS */}
      {activeTab === 'rewards' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={rewardSearch}
                onChange={(e) => setRewardSearch(e.target.value)}
                placeholder="Search code (ALN-RW-...), winner, IG handle, mobile..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#C89B62]"
              />
            </div>

            <select
              value={rewardCampaignFilter}
              onChange={(e) => setRewardCampaignFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium"
            >
              <option value="">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={rewardStatusFilter}
              onChange={(e) => setRewardStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium"
            >
              <option value="">All Statuses</option>
              <option value="issued">Issued (Unclaimed)</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved at POS</option>
              <option value="redeemed">Redeemed</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Campaign</th>
                    <th className="py-3 px-4">Winner / Handle</th>
                    <th className="py-3 px-4">Mobile (Masked)</th>
                    <th className="py-3 px-4">Benefit</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rewards.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500">
                        No rewards match current filters.
                      </td>
                    </tr>
                  ) : (
                    rewards.map((rw) => (
                      <tr key={rw.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-[#111827]">{rw.rewardCode}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{rw.campaignName}</div>
                          {rw.redeemedInvoiceNo && (
                            <div className="text-[11px] text-emerald-700 font-mono">
                              Bill: {rw.redeemedInvoiceNo}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{rw.holderName}</div>
                          {rw.instagramUsername && (
                            <div className="text-[11px] text-slate-500">@{rw.instagramUsername}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">{rw.holderPhoneMasked}</td>
                        <td className="py-3 px-4 font-bold text-[#8A652F]">{rw.discountLabel}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {new Date(rw.redeemExpiresAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getStatusPill(rw.status)}`}>
                            {rw.status}
                          </span>
                          {rw.suspiciousAttempts > 0 && (
                            <span className="ml-1.5 text-[10px] font-bold text-rose-600">
                              ({rw.suspiciousAttempts} alerts)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {isAdmin && rw.status !== 'redeemed' && rw.status !== 'revoked' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setAssigningReward(rw)
                                  setAssignForm({
                                    customerId: rw.customerId || '',
                                    holderName: rw.holderName,
                                    phone: '',
                                    instagramUsername: rw.instagramUsername || '',
                                    createCustomerIfMissing: true,
                                  })
                                }}
                                title="Assign / Update Winner"
                                className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                              >
                                Assign
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerateLink(rw)}
                                title="Regenerate Private Claim Link"
                                className="px-2 py-1 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold cursor-pointer"
                              >
                                Regen Link
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRevokingReward(rw)
                                  setActionReason('')
                                }}
                                title="Revoke Reward"
                                className="px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                              >
                                Revoke
                              </button>
                            </>
                          )}
                          {isAdmin && (rw.status === 'redeemed' || rw.status === 'expired') && (
                            <button
                              type="button"
                              onClick={() => {
                                setReissuingReward(rw)
                                setActionReason('')
                                setReissueExtendDays(7)
                              }}
                              title="Exceptional Admin Reissue"
                              className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                            >
                              Reissue
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REDEMPTION HISTORY */}
      {activeTab === 'redemptions' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={redemptionSearch}
                onChange={(e) => setRedemptionSearch(e.target.value)}
                placeholder="Search invoice no, reward code, customer, cashier..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#C89B62]"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Redeemed At</th>
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Reward Ref</th>
                    <th className="py-3 px-4">Campaign</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Cashier</th>
                    <th className="py-3 px-4 text-right">Discount</th>
                    <th className="py-3 px-4 text-right">Final Bill</th>
                    <th className="py-3 px-4">DM Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {redemptions.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        No reward redemptions found.
                      </td>
                    </tr>
                  ) : (
                    redemptions.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-600">
                          {new Date(r.redeemedAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#111827]">{r.invoiceNo}</td>
                        <td className="py-3 px-4 font-mono text-[#8A652F] font-semibold">{r.rewardCode}</td>
                        <td className="py-3 px-4">{r.campaignName}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{r.customerName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{r.customerPhoneMasked}</div>
                        </td>
                        <td className="py-3 px-4">{r.cashierName}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">
                          -{formatCurrency(r.discountAppliedRupees)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#111827]">
                          {formatCurrency(r.billFinalTotalRupees)}
                        </td>
                        <td className="py-3 px-4">
                          {r.dmVerifiedByCashier ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                              DM Checked
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Standard QR</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FRAUD & AUDIT LOGS (ADMIN ONLY) */}
      {activeTab === 'audit' && isAdmin && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <ShieldAlert className="w-4 h-4 text-[#8A652F]" />
              Immutable security & fraud event ledger
            </div>
            <select
              value={auditSeverity}
              onChange={(e) => setAuditSeverity(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium"
            >
              <option value="">All Severities</option>
              <option value="critical">Critical Alerts</option>
              <option value="warning">Warnings</option>
              <option value="info">Info Events</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Event</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Reward / Campaign</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              log.severity === 'critical'
                                ? 'bg-rose-100 text-rose-800'
                                : log.severity === 'warning'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.severity}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-800">{log.eventType}</td>
                        <td className="py-3 px-4">
                          {log.actorName} <span className="text-[10px] text-slate-400">({log.actorType})</span>
                        </td>
                        <td className="py-3 px-4">
                          {log.rewardCode && <span className="font-mono text-[#8A652F]">{log.rewardCode}</span>}
                          {log.campaignName && <div className="text-[11px] text-slate-500">{log.campaignName}</div>}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Campaign Filter</label>
                <select
                  value={analyticsCampaignFilter}
                  onChange={(e) => setAnalyticsCampaignFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium"
                >
                  <option value="">All Campaigns</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">From Date</label>
                <input
                  type="date"
                  value={analyticsFromDate}
                  onChange={(e) => setAnalyticsFromDate(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">To Date</label>
                <input
                  type="date"
                  value={analyticsToDate}
                  onChange={(e) => setAnalyticsToDate(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportAnalyticsCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111827] text-[#E8C99B] text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV Report
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold text-slate-500">Average Reward Bill</div>
              <div className="text-xl font-extrabold text-[#111827] mt-1">
                {formatCurrency(kpis?.averageBillValueRupees ?? 0)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold text-slate-500">Expired Percentage</div>
              <div className="text-xl font-extrabold text-rose-600 mt-1">
                {kpis?.expiredRewardRate ?? 0}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold text-slate-500">Rejected / Alert Attempts (30d)</div>
              <div className="text-xl font-extrabold text-amber-600 mt-1">
                {kpis?.rejectedOrSuspiciousAttempts ?? 0}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-semibold text-slate-500">Unique Customer Participation</div>
              <div className="text-xl font-extrabold text-emerald-700 mt-1">
                {kpis?.uniqueCustomersParticipated ?? 0}
              </div>
            </div>
          </div>

          {/* Campaign Performance Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm text-[#111827]">
              Campaign-Wise Performance
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-2.5 px-4">Campaign</th>
                    <th className="py-2.5 px-4">Influencer</th>
                    <th className="py-2.5 px-4 text-right">Issued</th>
                    <th className="py-2.5 px-4 text-right">Claimed</th>
                    <th className="py-2.5 px-4 text-right">Redeemed</th>
                    <th className="py-2.5 px-4 text-right">Conversion</th>
                    <th className="py-2.5 px-4 text-right">Discounts</th>
                    <th className="py-2.5 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campaignPerf.map((row) => (
                    <tr key={row.campaignId}>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{row.name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{row.influencerName}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.issuedCount}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.claimedCount}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700 font-bold">
                        {row.redeemedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.conversionRate}%</td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-600">
                        {formatCurrency(row.discountRupees)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#111827]">
                        {formatCurrency(row.revenueRupees)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Influencer Performance Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm text-[#111827]">
              Influencer-Wise Attribution
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-2.5 px-4">Influencer / Source</th>
                    <th className="py-2.5 px-4 text-right">Campaigns</th>
                    <th className="py-2.5 px-4 text-right">Issued</th>
                    <th className="py-2.5 px-4 text-right">Redeemed</th>
                    <th className="py-2.5 px-4 text-right">Conversion</th>
                    <th className="py-2.5 px-4 text-right">Discounts</th>
                    <th className="py-2.5 px-4 text-right">Revenue Driven</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {influencerPerf.map((row) => (
                    <tr key={row.influencerName}>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{row.influencerName}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.campaigns}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.issued}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700 font-bold">{row.redeemed}</td>
                      <td className="py-2.5 px-4 text-right font-mono">{row.conversionRate}%</td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-600">
                        {formatCurrency(row.discountRupees)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#111827]">
                        {formatCurrency(row.revenueRupees)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT CAMPAIGN */}
      {isCampaignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h3 className="text-base font-extrabold text-[#111827]">
                {editingCampaign ? 'Edit ALAN Reward Campaign' : 'Create ALAN Reward Campaign'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCampaignModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCampaign} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Campaign Name *</label>
                  <input
                    required
                    value={campForm.name}
                    onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                    placeholder="e.g. ALAN Linen Summer Reel Drop"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Campaign Type</label>
                  <select
                    value={campForm.campaignType}
                    onChange={(e) => setCampForm({ ...campForm, campaignType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {CAMPAIGN_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Influencer Name</label>
                  <input
                    value={campForm.influencerName}
                    onChange={(e) => setCampForm({ ...campForm, influencerName: e.target.value })}
                    placeholder="@creator_handle or Name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Discount Value ({campForm.discountType === 'percentage' ? '1–100%' : '₹'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={campForm.discountType === 'percentage' ? 100 : 100000}
                    step="0.5"
                    required
                    value={campForm.discountValue}
                    onChange={(e) => setCampForm({ ...campForm, discountValue: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pass Validity (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={campForm.defaultRewardValidityDays}
                    onChange={(e) =>
                      setCampForm({ ...campForm, defaultRewardValidityDays: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedCampaign((v) => !v)}
                    className="text-xs font-bold text-[#8A652F] hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {showAdvancedCampaign ? 'Hide Advanced Options' : 'Show More Options (Optional Rules & Categories)'}
                  </button>
                </div>

                {showAdvancedCampaign && (
                  <>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Instagram Reel URL</label>
                      <input
                        value={campForm.instagramReelUrl}
                        onChange={(e) => setCampForm({ ...campForm, instagramReelUrl: e.target.value })}
                        placeholder="https://instagram.com/reel/..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Campaign Banner Image URL</label>
                      <input
                        value={campForm.bannerUrl}
                        onChange={(e) => setCampForm({ ...campForm, bannerUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700 block mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={campForm.description}
                        onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Discount Type</label>
                      <select
                        value={campForm.discountType}
                        onChange={(e) =>
                          setCampForm({ ...campForm, discountType: e.target.value as 'percentage' | 'fixed' })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (₹)</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Max Discount Cap (₹ optional)</label>
                      <input
                        type="number"
                        min={0}
                        value={campForm.maxDiscountRupees}
                        onChange={(e) => setCampForm({ ...campForm, maxDiscountRupees: e.target.value })}
                        placeholder="No cap"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Min Purchase Amount (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={campForm.minPurchaseRupees}
                        onChange={(e) => setCampForm({ ...campForm, minPurchaseRupees: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Max Rewards Cap</label>
                      <input
                        type="number"
                        min={1}
                        value={campForm.maxRewards}
                        onChange={(e) => setCampForm({ ...campForm, maxRewards: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Campaign Start Date</label>
                      <input
                        type="date"
                        required
                        value={campForm.startsAt}
                        onChange={(e) => setCampForm({ ...campForm, startsAt: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Campaign End Date</label>
                      <input
                        type="date"
                        required
                        value={campForm.endsAt}
                        onChange={(e) => setCampForm({ ...campForm, endsAt: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Status</label>
                      <select
                        value={campForm.status}
                        onChange={(e) => setCampForm({ ...campForm, status: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      >
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="paused">Paused</option>
                        <option value="ended">Ended</option>
                      </select>
                    </div>

                    <div className="flex flex-col justify-end gap-2">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={campForm.allowStacking}
                          onChange={(e) => setCampForm({ ...campForm, allowStacking: e.target.checked })}
                        />
                        <span className="font-medium text-slate-700">Allow discount stacking (Default: Disabled)</span>
                      </label>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700 block mb-1">
                        Eligible Categories (leave empty for all garments)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => {
                          const checked = campForm.eligibleCategoryIds.includes(cat.id)
                          return (
                            <label
                              key={cat.id}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                                checked
                                  ? 'bg-[#111827] text-[#E8C99B] border-[#111827]'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="hidden"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? campForm.eligibleCategoryIds.filter((id) => id !== cat.id)
                                    : [...campForm.eligibleCategoryIds, cat.id]
                                  setCampForm({ ...campForm, eligibleCategoryIds: next })
                                }}
                              />
                              {cat.name}
                            </label>
                          )
                        })}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700 block mb-1">
                        Applicable Products Filter (optional)
                      </label>
                      <select
                        multiple
                        value={campForm.eligibleProductIds}
                        onChange={(e) =>
                          setCampForm({
                            ...campForm,
                            eligibleProductIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                          })
                        }
                        className="w-full h-24 px-3 py-1.5 border border-slate-300 rounded-lg text-[11px]"
                      >
                        {products.slice(0, 80).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.sku}) — ₹{p.sellingPrice}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700 block mb-1">Terms & Conditions</label>
                      <textarea
                        rows={2}
                        value={campForm.termsAndConditions}
                        onChange={(e) => setCampForm({ ...campForm, termsAndConditions: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCampaignModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#111827] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingCampaign ? 'Save Changes' : 'Create Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: GENERATE INDIVIDUAL OR BULK REWARDS */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-[#111827]">Generate Private ALAN Reward Passes</h3>
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateRewards} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Campaign *</label>
                <select
                  required
                  value={genForm.campaignId}
                  onChange={(e) => setGenForm({ ...genForm, campaignId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="">Choose a campaign...</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.discountLabel} • {c.issuedCount}/{c.maxRewards})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setGenForm({ ...genForm, mode: 'single' })}
                  className={`py-2 rounded-lg font-bold cursor-pointer ${
                    genForm.mode === 'single' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
                  }`}
                >
                  Assign Single Winner
                </button>
                <button
                  type="button"
                  onClick={() => setGenForm({ ...genForm, mode: 'bulk' })}
                  className={`py-2 rounded-lg font-bold cursor-pointer ${
                    genForm.mode === 'bulk' ? 'bg-white shadow-xs text-[#111827]' : 'text-slate-600'
                  }`}
                >
                  Bulk Batch Generate
                </button>
              </div>

              {genForm.mode === 'single' ? (
                <div className="space-y-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Link Existing Customer (Optional)</label>
                    <select
                      value={genForm.selectedCustomerId}
                      onChange={(e) => {
                        const cid = e.target.value
                        const cust = customers.find((c) => c.id === cid)
                        setGenForm({
                          ...genForm,
                          selectedCustomerId: cid,
                          holderName: cust ? cust.name : genForm.holderName,
                          phone: cust ? cust.phone : genForm.phone,
                        })
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="">Register winner manually below</option>
                      {customers.map((cust) => (
                        <option key={cust.id} value={cust.id}>
                          {cust.name} — {cust.phone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Winner Name *</label>
                    <input
                      required
                      value={genForm.holderName}
                      onChange={(e) => setGenForm({ ...genForm, holderName: e.target.value })}
                      placeholder="Full name"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
                      <input
                        value={genForm.phone}
                        onChange={(e) => setGenForm({ ...genForm, phone: e.target.value })}
                        placeholder="10-digit mobile"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Instagram Username</label>
                      <input
                        value={genForm.instagramUsername}
                        onChange={(e) => setGenForm({ ...genForm, instagramUsername: e.target.value })}
                        placeholder="@username"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Number of Passes to Generate (1-200)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={genForm.count}
                    onChange={(e) => setGenForm({ ...genForm, count: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Override Validity (Days, optional)</label>
                <input
                  type="number"
                  min={1}
                  value={genForm.validityDays}
                  onChange={(e) => setGenForm({ ...genForm, validityDays: e.target.value })}
                  placeholder="Uses campaign default (7 days)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#111827] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Generating...' : 'Generate Secure Link(s)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSIGN WINNER */}
      {assigningReward && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-[#111827]">
                Assign Winner — {assigningReward.rewardCode}
              </h3>
              <button type="button" onClick={() => setAssigningReward(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleConfirmAssign} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Winner Full Name *</label>
                <input
                  required
                  value={assignForm.holderName}
                  onChange={(e) => setAssignForm({ ...assignForm, holderName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
                <input
                  value={assignForm.phone}
                  onChange={(e) => setAssignForm({ ...assignForm, phone: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Instagram Username</label>
                <input
                  value={assignForm.instagramUsername}
                  onChange={(e) => setAssignForm({ ...assignForm, instagramUsername: e.target.value })}
                  placeholder="@handle"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAssigningReward(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#111827] text-[#E8C99B] font-bold cursor-pointer"
                >
                  Save Winner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REVOKE REWARD */}
      {revokingReward && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-rose-700">
                Revoke Pass — {revokingReward.rewardCode}
              </h3>
              <button type="button" onClick={() => setRevokingReward(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleConfirmRevoke} className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">
                Revoking permanently deactivates this reward pass and blocks in-store scanning.
              </p>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Revocation Reason *</label>
                <input
                  required
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="e.g. Duplicate account claim / giveaway disqualified"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setRevokingReward(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
                >
                  Confirm Revoke
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN EXCEPTIONAL REISSUE */}
      {reissuingReward && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-[#111827]">
                Admin Exceptional Reissue — {reissuingReward.rewardCode}
              </h3>
              <button type="button" onClick={() => setReissuingReward(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleConfirmReissue} className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">
                Completed redemptions never automatically reopen on bill return. This action issues a fresh linked replacement pass with an immutable Admin audit log entry.
              </p>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Audit Reason *</label>
                <input
                  required
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="e.g. Defective item full return approved by manager"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Validity Window (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={reissueExtendDays}
                  onChange={(e) => setReissueExtendDays(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReissuingReward(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#111827] text-[#E8C99B] font-bold cursor-pointer"
                >
                  Issue Replacement Pass
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
