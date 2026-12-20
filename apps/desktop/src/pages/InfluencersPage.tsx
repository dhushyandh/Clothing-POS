import React, { useCallback, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import {
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Ticket,
  ToggleLeft,
  ToggleRight,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import alanLogoImg from '../assets/alan-logo.png'
import { buildCouponShareUrl, couponsApi } from '../services/api/apiClient'
import { useAuthStore } from '../stores/authStore'
import { usePosStore } from '../stores/posStore'

type SubTab = 'influencers' | 'coupons' | 'redemptions'

const STATUS_BADGE: Record<string, string> = {
  Active: 'bg-slate-900 text-[#E8C99B] border-slate-800',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Redeemed: 'bg-amber-50 text-amber-800 border-amber-200',
  'Limit reached': 'bg-orange-50 text-orange-800 border-orange-200',
  Expired: 'bg-rose-50 text-rose-700 border-rose-200',
  Disabled: 'bg-slate-100 text-slate-500 border-slate-200',
}

function formatMoney(val: number): string {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function generatePreviewCode(type: 'public' | 'exclusive'): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let s = ''
  for (let i = 0; i < 6; i++) {
    s += chars[Math.floor(Math.random() * chars.length)]
  }
  return type === 'exclusive' ? `ALAN-${s}` : `PROMO${s.slice(0, 4)}`
}

export const InfluencersPage: React.FC = () => {
  const { currentUser, serverAuthenticated, logout } = useAuthStore()
  const { customers } = usePosStore()
  const isAdmin = currentUser?.role === 'Admin'

  const [subTab, setSubTab] = useState<SubTab>('influencers')
  const [loading, setLoading] = useState(true)

  // Data
  const [influencers, setInfluencers] = useState<any[]>([])
  const [coupons, setCoupons] = useState<any[]>([])
  const [summary, setSummary] = useState({
    activeCoupons: 0,
    redeemedCoupons: 0,
    expiredCoupons: 0,
    totalSalesGeneratedRupees: 0,
    totalDiscountsProvidedRupees: 0,
  })
  const [redemptions, setRedemptions] = useState<any[]>([])

  // Filters
  const [infSearch, setInfSearch] = useState('')
  const [infStatusFilter, setInfStatusFilter] = useState('')
  const [couponSearch, setCouponSearch] = useState('')
  const [couponStatusFilter, setCouponStatusFilter] = useState('')
  const [couponInfluencerFilter, setCouponInfluencerFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [redemptionSearch, setRedemptionSearch] = useState('')

  // Modals
  const [isInfModalOpen, setIsInfModalOpen] = useState(false)
  const [editingInf, setEditingInf] = useState<any | null>(null)
  const [viewingInfProfile, setViewingInfProfile] = useState<any | null>(null)

  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null)

  const [qrModalCoupon, setQrModalCoupon] = useState<any | null>(null)
  const [qrModalDataUrl, setQrModalDataUrl] = useState('')

  const [reinstateTarget, setReinstateTarget] = useState<any | null>(null)
  const [reinstateReason, setReinstateReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Forms
  const [infForm, setInfForm] = useState({
    name: '',
    instagramUsername: '',
    phone: '',
    socialProfileUrl: '',
    notes: '',
    status: 'active' as 'active' | 'inactive',
  })

  const nowLocalIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  const weekLaterIso = () =>
    new Date(Date.now() + 7 * 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)

  const [couponForm, setCouponForm] = useState({
    couponName: '',
    couponCode: '',
    couponType: 'public' as 'public' | 'exclusive',
    influencerId: '',
    discountPercent: 10,
    minPurchaseRupees: '',
    maxDiscountRupees: '',
    startsAt: nowLocalIso(),
    expiresAt: weekLaterIso(),
    maxRedemptions: 50,
    onePerCustomer: false,
    allowStacking: false,
    assignedCustomerId: '',
    assignedCustomerName: '',
    assignedCustomerPhone: '',
    status: 'active' as 'active' | 'inactive',
    notes: '',
  })

  const loadData = useCallback(async () => {
    if (!serverAuthenticated) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [infRes, cpnRes, rdmRes] = await Promise.all([
        couponsApi.listInfluencers({
          search: infSearch || undefined,
          status: infStatusFilter || undefined,
        }),
        couponsApi.listCoupons({
          search: couponSearch || undefined,
          status: couponStatusFilter || undefined,
          influencerId: couponInfluencerFilter || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        couponsApi.listRedemptions({
          search: redemptionSearch || undefined,
          influencerId: couponInfluencerFilter || undefined,
        }),
      ])

      if (infRes?.success) setInfluencers(infRes.influencers || [])
      if (cpnRes?.success) {
        setCoupons(cpnRes.coupons || [])
        if (cpnRes.summary) setSummary(cpnRes.summary)
      }
      if (rdmRes?.success) setRedemptions(rdmRes.redemptions || [])
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load influencer & coupon data')
    } finally {
      setLoading(false)
    }
  }, [
    serverAuthenticated,
    infSearch,
    infStatusFilter,
    couponSearch,
    couponStatusFilter,
    couponInfluencerFilter,
    fromDate,
    toDate,
    redemptionSearch,
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openAddInfluencer = () => {
    setEditingInf(null)
    setInfForm({
      name: '',
      instagramUsername: '',
      phone: '',
      socialProfileUrl: '',
      notes: '',
      status: 'active',
    })
    setIsInfModalOpen(true)
  }

  const openEditInfluencer = (inf: any) => {
    setEditingInf(inf)
    setInfForm({
      name: inf.name || '',
      instagramUsername: inf.instagramUsername?.replace(/^@/, '') || '',
      phone: inf.phone || '',
      socialProfileUrl: inf.socialProfileUrl || '',
      notes: inf.notes || '',
      status: inf.status === 'inactive' ? 'inactive' : 'active',
    })
    setIsInfModalOpen(true)
  }

  const openInfluencerProfile = async (infId: string) => {
    const res = await couponsApi.getInfluencerProfile(infId)
    if (res?.success && res.profile) {
      setViewingInfProfile(res.profile)
    } else {
      toast.error(res?.error || 'Could not load influencer profile')
    }
  }

  const handleSaveInfluencer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!serverAuthenticated) {
      toast.error('Server session inactive or expired. Click "Sign Out & Re-Sign In" to authenticate.')
      return
    }
    setSubmitting(true)
    try {
      const res = editingInf
        ? await couponsApi.updateInfluencer(editingInf.id, infForm)
        : await couponsApi.createInfluencer(infForm)
      if (res?.success) {
        toast.success(editingInf ? 'Influencer updated' : 'Influencer added')
        setIsInfModalOpen(false)
        await loadData()
      } else {
        toast.error(res?.error || 'Failed to save influencer')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const toggleInfluencerActive = async (inf: any) => {
    const next = inf.status === 'active' ? 'inactive' : 'active'
    const res = await couponsApi.updateInfluencer(inf.id, { status: next })
    if (res?.success) {
      toast.success(`${inf.name} marked ${next}`)
      await loadData()
    } else {
      toast.error(res?.error || 'Status update failed')
    }
  }

  const openCreateCoupon = (presetInfluencerId = '') => {
    setEditingCoupon(null)
    setCouponForm({
      couponName: '',
      couponCode: '',
      couponType: 'public',
      influencerId: presetInfluencerId,
      discountPercent: 10,
      minPurchaseRupees: '',
      maxDiscountRupees: '',
      startsAt: nowLocalIso(),
      expiresAt: weekLaterIso(),
      maxRedemptions: 50,
      onePerCustomer: false,
      allowStacking: false,
      assignedCustomerId: '',
      assignedCustomerName: '',
      assignedCustomerPhone: '',
      status: 'active',
      notes: '',
    })
    setIsCouponModalOpen(true)
  }

  const openEditCoupon = (c: any) => {
    setEditingCoupon(c)
    const toLocalInput = (iso: string) => {
      if (!iso) return ''
      const d = new Date(iso)
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    }
    setCouponForm({
      couponName: c.couponName,
      couponCode: c.couponCode,
      couponType: c.couponType,
      influencerId: c.influencerId || '',
      discountPercent: c.discountPercent,
      minPurchaseRupees: c.minPurchaseRupees ? String(c.minPurchaseRupees) : '',
      maxDiscountRupees: c.maxDiscountRupees !== null && c.maxDiscountRupees !== undefined ? String(c.maxDiscountRupees) : '',
      startsAt: toLocalInput(c.startsAt),
      expiresAt: toLocalInput(c.expiresAt),
      maxRedemptions: c.maxRedemptions,
      onePerCustomer: Boolean(c.onePerCustomer),
      allowStacking: Boolean(c.allowStacking),
      assignedCustomerId: c.assignedCustomerId || '',
      assignedCustomerName: c.assignedCustomerName || '',
      assignedCustomerPhone: c.assignedCustomerPhone || '',
      status: c.status,
      notes: c.notes || '',
    })
    setIsCouponModalOpen(true)
  }

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    try {
      const payload = {
        couponName: couponForm.couponName.trim(),
        couponCode: couponForm.couponCode.trim() || undefined,
        couponType: couponForm.couponType,
        influencerId: couponForm.influencerId || null,
        discountPercent: Math.min(100, Math.max(1, Math.round(Number(couponForm.discountPercent)))),
        minPurchaseRupees: couponForm.minPurchaseRupees ? Number(couponForm.minPurchaseRupees) : 0,
        maxDiscountRupees: couponForm.maxDiscountRupees ? Number(couponForm.maxDiscountRupees) : null,
        startsAt: new Date(couponForm.startsAt).toISOString(),
        expiresAt: new Date(couponForm.expiresAt).toISOString(),
        maxRedemptions: couponForm.couponType === 'exclusive' ? 1 : Math.max(1, Number(couponForm.maxRedemptions || 1)),
        onePerCustomer: couponForm.couponType === 'exclusive' ? true : couponForm.onePerCustomer,
        allowStacking: couponForm.allowStacking,
        assignedCustomerId: couponForm.assignedCustomerId || null,
        assignedCustomerName: couponForm.assignedCustomerName.trim() || null,
        assignedCustomerPhone: couponForm.assignedCustomerPhone.trim() || null,
        status: couponForm.status,
        notes: couponForm.notes.trim() || undefined,
      }

      const res = editingCoupon
        ? await couponsApi.updateCoupon(editingCoupon.id, payload)
        : await couponsApi.createCoupon(payload)

      if (res?.success) {
        toast.success(
          editingCoupon
            ? 'Coupon updated'
            : `Coupon ${res.couponCode} created`
        )
        setIsCouponModalOpen(false)
        await loadData()
      } else {
        toast.error(res?.error || 'Failed to save coupon')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const toggleCouponStatus = async (c: any) => {
    const nextStatus = c.status === 'active' ? 'inactive' : 'active'
    const res = await couponsApi.updateCoupon(c.id, { status: nextStatus })
    if (res?.success) {
      toast.success(`Coupon ${c.couponCode} ${nextStatus === 'active' ? 'enabled' : 'disabled'}`)
      await loadData()
    } else {
      toast.error(res?.error || 'Update failed')
    }
  }

  const openCouponQrModal = async (c: any) => {
    setQrModalCoupon(c)
    try {
      // Encodes clickable public pass URL (`https://.../?coupon=CODE`) using the unified coupon identifier
      const url = await QRCode.toDataURL(buildCouponShareUrl(c.couponCode), {
        width: 260,
        margin: 2,
        errorCorrectionLevel: 'M',
      })
      setQrModalDataUrl(url)
    } catch {
      setQrModalDataUrl('')
    }
  }

  const downloadBrandedCouponQrPng = async (c: any) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 820
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#161210'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.strokeStyle = '#C89B62'
    ctx.lineWidth = 4
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48)

    try {
      const logo = new Image()
      logo.src = alanLogoImg
      await new Promise<void>((r) => {
        logo.onload = () => r()
        logo.onerror = () => r()
      })
      if (logo.naturalWidth > 0) {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(268, 52, 104, 104)
        ctx.drawImage(logo, 276, 60, 88, 88)
      }
    } catch {
      // ignore logo failure
    }

    ctx.textAlign = 'center'
    ctx.fillStyle = '#E8C99B'
    ctx.font = 'bold 20px sans-serif'
    ctx.fillText('ALAN STORE PRIVILEGE COUPON', 320, 198)

    ctx.fillStyle = '#FFFFFF'
    ctx.font = 'bold 48px sans-serif'
    ctx.fillText(`${c.discountPercent}% OFF`, 320, 260)

    if (c.influencerName) {
      ctx.fillStyle = '#C89B62'
      ctx.font = 'bold 20px sans-serif'
      ctx.fillText(`With ${c.influencerName}`, 320, 298)
    }

    const qrUrl = await QRCode.toDataURL(buildCouponShareUrl(c.couponCode), { width: 320, margin: 2 })
    const qrImg = new Image()
    qrImg.src = qrUrl
    await new Promise<void>((r) => {
      qrImg.onload = () => r()
      qrImg.onerror = () => r()
    })
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(160, 326, 320, 320)
    ctx.drawImage(qrImg, 170, 336, 300, 300)

    ctx.fillStyle = '#E8C99B'
    ctx.font = 'bold 30px monospace'
    ctx.fillText(c.couponCode, 320, 696)

    const exp = new Date(c.expiresAt).toLocaleDateString('en-IN')
    ctx.fillStyle = '#9CA3AF'
    ctx.font = '16px sans-serif'
    ctx.fillText(`Show QR or tell code at ALAN billing • Valid till ${exp}`, 320, 744)

    const a = document.createElement('a')
    a.download = `${c.couponCode}-ALAN-Coupon.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  const handleShareCoupon = async (c: any) => {
    const link = buildCouponShareUrl(c.couponCode)
    const shareText = `ALAN Exclusive Offer: Use code ${c.couponCode} for ${c.discountPercent}% OFF in-store! Valid till ${new Date(c.expiresAt).toLocaleDateString('en-IN')}. View pass: ${link}`
    if (navigator.share) {
      try {
        await navigator.share({ title: `ALAN Coupon ${c.couponCode}`, text: shareText, url: link })
        return
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard.writeText(shareText)
    toast.success('Coupon link & share message copied to clipboard')
  }

  const handlePrintCoupon = (c: any) => {
    const w = window.open('', '_blank', 'width=420,height=560')
    if (!w) {
      toast.error('Pop-up blocked. Allow pop-ups to print coupon.')
      return
    }
    w.document.write(`
      <html><head><title>ALAN Coupon - ${c.couponCode}</title></head>
      <body style="font-family: sans-serif; text-align: center; padding: 24px;">
        <h2 style="margin: 0 0 6px;">ALAN</h2>
        <div style="font-size: 12px; color: #555; margin-bottom: 12px;">STORE COUPON</div>
        <div style="font-size: 32px; font-weight: 800; margin-bottom: 8px;">${c.discountPercent}% OFF</div>
        ${c.influencerName ? `<div style="font-size: 13px; margin-bottom: 10px;">Influencer: <b>${c.influencerName}</b></div>` : ''}
        ${qrModalDataUrl ? `<img src="${qrModalDataUrl}" style="width: 180px; height: 180px; margin: 10px auto; display: block;" />` : ''}
        <div style="font-family: monospace; font-size: 22px; font-weight: 800; border: 2px dashed #111; padding: 8px 14px; display: inline-block; margin-top: 8px;">
          ${c.couponCode}
        </div>
        <div style="font-size: 11px; color: #444; margin-top: 12px;">
          Show this QR or mention the code at ALAN billing.<br/>
          Valid until ${new Date(c.expiresAt).toLocaleString('en-IN')}
        </div>
        <script>window.print();</script>
      </body></html>
    `)
    w.document.close()
  }

  const handleReinstate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reinstateTarget || submitting) return
    setSubmitting(true)
    try {
      const res = await couponsApi.reinstateRedemption(reinstateTarget.id, reinstateReason)
      if (res?.success) {
        toast.success(`Reinstated coupon ${res.reinstatedCouponCode}`)
        setReinstateTarget(null)
        setReinstateReason('')
        await loadData()
      } else {
        toast.error(res?.error || 'Reinstatement failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1720px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            Influencers & Coupons
          </h2>
          <p className="text-xs text-slate-500">
            Manage influencer partnerships, public promo codes, exclusive single-use giveaway coupons, and redemptions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={openAddInfluencer}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C89B62] bg-[#FAF6EE] hover:bg-[#F3E9D7] text-[#5C411C] text-xs font-bold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Influencer
              </button>
              <button
                type="button"
                onClick={() => openCreateCoupon()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] text-xs font-bold shadow-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Coupon
              </button>
            </>
          )}
        </div>
      </div>

      {!serverAuthenticated && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <strong>Server Session Required:</strong> You are currently in an offline or expired local session. Sign in again while online to manage live influencer profiles and coupons.
            </div>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="px-3.5 py-2 rounded-lg bg-[#161210] text-[#E8C99B] hover:bg-[#231D19] font-bold text-xs shrink-0 cursor-pointer"
          >
            Sign Out & Re-Sign In
          </button>
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'influencers', label: 'Influencers', icon: Users },
            { id: 'coupons', label: 'Coupons & Dashboard', icon: Ticket },
            { id: 'redemptions', label: 'Redemption History', icon: BarChart3 },
          ] as { id: SubTab; label: string; icon: any }[]
        ).map((t) => {
          const Icon = t.icon
          const active = subTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#161210] text-[#E8C99B] shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: INFLUENCERS */}
      {subTab === 'influencers' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={infSearch}
                onChange={(e) => setInfSearch(e.target.value)}
                placeholder="Search influencer name, @username, mobile..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#C89B62]"
              />
            </div>
            <select
              value={infStatusFilter}
              onChange={(e) => setInfStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Influencer</th>
                    <th className="py-3 px-4">Contact / Social</th>
                    <th className="py-3 px-4 text-right">Coupons (Active / Exp)</th>
                    <th className="py-3 px-4 text-right">Redemptions</th>
                    <th className="py-3 px-4 text-right">Sales Generated</th>
                    <th className="py-3 px-4 text-right">Discounts Given</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {influencers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        No influencers added yet. Click &ldquo;Add Influencer&rdquo; to register your first partner.
                      </td>
                    </tr>
                  ) : (
                    influencers.map((inf) => (
                      <tr key={inf.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{inf.name}</div>
                          {inf.instagramUsername && (
                            <div className="text-[11px] text-slate-500">{inf.instagramUsername}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {inf.phone && <div className="font-mono text-[11px]">{inf.phone}</div>}
                          {inf.socialProfileUrl && (
                            <a
                              href={inf.socialProfileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-[#8A652F] hover:underline"
                            >
                              Profile <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                          {!inf.phone && !inf.socialProfileUrl && <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          <span className="font-bold text-slate-900">{inf.couponsCount}</span>
                          <span className="text-slate-400 ml-1">
                            ({inf.activeOffers} act / {inf.expiredOffers} exp)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          {inf.totalRedemptions}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          {formatMoney(inf.totalSalesGeneratedRupees)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-amber-800">
                          {formatMoney(inf.totalDiscountsProvidedRupees)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              inf.status === 'active'
                                ? 'bg-slate-900 text-[#E8C99B] border-slate-800'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {inf.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => openInfluencerProfile(inf.id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            Profile
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openCreateCoupon(inf.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#C89B62]/60 text-[#5C411C] font-bold cursor-pointer"
                              >
                                + Coupon
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditInfluencer(inf)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleInfluencerActive(inf)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                                title={inf.status === 'active' ? 'Deactivate' : 'Activate'}
                              >
                                {inf.status === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                            </>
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

      {/* TAB 2: COUPONS & DASHBOARD */}
      {subTab === 'coupons' && (
        <div className="space-y-4">
          {/* 5 Real Database KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Active Coupons</span>
              <div className="text-2xl font-extrabold text-[#111827] mt-1">{summary.activeCoupons}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Redeemed Coupons</span>
              <div className="text-2xl font-extrabold text-[#111827] mt-1">{summary.redeemedCoupons}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Expired Coupons</span>
              <div className="text-2xl font-extrabold text-rose-600 mt-1">{summary.expiredCoupons}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Total Sales Generated</span>
              <div className="text-2xl font-extrabold text-[#111827] mt-1">
                {formatMoney(summary.totalSalesGeneratedRupees)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Total Discounts Provided</span>
              <div className="text-2xl font-extrabold text-[#8A652F] mt-1">
                {formatMoney(summary.totalDiscountsProvidedRupees)}
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={couponSearch}
                onChange={(e) => setCouponSearch(e.target.value)}
                placeholder="Search code, coupon name, influencer, customer..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#C89B62]"
              />
            </div>

            <select
              value={couponStatusFilter}
              onChange={(e) => setCouponStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Redeemed">Redeemed</option>
              <option value="Limit reached">Limit reached</option>
              <option value="Expired">Expired</option>
              <option value="Disabled">Disabled</option>
            </select>

            <select
              value={couponInfluencerFilter}
              onChange={(e) => setCouponInfluencerFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
            >
              <option value="">All Influencers</option>
              {influencers.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              title="From date"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              title="To date"
            />
          </div>

          {/* Coupons Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Coupon Code</th>
                    <th className="py-3 px-4">Influencer</th>
                    <th className="py-3 px-4">Discount</th>
                    <th className="py-3 px-4">Redemptions / Limit</th>
                    <th className="py-3 px-4">Expiry Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {coupons.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        No coupons found matching filters.
                      </td>
                    </tr>
                  ) : (
                    coupons.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-[#111827]">{c.couponCode}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                c.couponType === 'exclusive'
                                  ? 'bg-[#FAF6EE] text-[#6E4E21] border border-[#C89B62]/50'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {c.couponType}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{c.couponName}</div>
                          {c.assignedCustomerName && (
                            <div className="text-[10px] text-slate-500">
                              Customer: {c.assignedCustomerName} ({c.assignedCustomerPhone || 'No mobile'})
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {c.influencerName || 'Store General'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-[#8A652F]">{c.discountPercent}% OFF</span>
                          {c.minPurchaseRupees > 0 && (
                            <div className="text-[10px] text-slate-500">Min ₹{c.minPurchaseRupees}</div>
                          )}
                          {c.maxDiscountRupees !== null && (
                            <div className="text-[10px] text-slate-500">Cap ₹{c.maxDiscountRupees}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                          {c.redemptionCount} / {c.maxRedemptions}
                          {c.onePerCustomer && (
                            <div className="text-[10px] font-sans text-slate-500">1 per customer</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {new Date(c.expiresAt).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              STATUS_BADGE[c.displayStatus] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {c.displayStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(c.couponCode)
                              toast.success(`Copied ${c.couponCode}`)
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                            title="Copy Coupon Code"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openCouponQrModal(c)}
                            className="p-1.5 rounded-lg border border-[#C89B62]/60 bg-[#FAF6EE] hover:bg-[#F3E9D7] text-[#5C411C] cursor-pointer"
                            title="Optional Coupon QR Code"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditCoupon(c)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCouponStatus(c)}
                                className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-600 cursor-pointer"
                              >
                                {c.status === 'active' ? 'Disable' : 'Enable'}
                              </button>
                            </>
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

      {/* TAB 3: REDEMPTION HISTORY */}
      {subTab === 'redemptions' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={redemptionSearch}
                onChange={(e) => setRedemptionSearch(e.target.value)}
                placeholder="Search invoice, coupon code, customer, cashier..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#C89B62]"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Coupon</th>
                    <th className="py-3 px-4">Influencer</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Cashier</th>
                    <th className="py-3 px-4 text-right">Discount</th>
                    <th className="py-3 px-4 text-right">Bill Total</th>
                    <th className="py-3 px-4">Status</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {redemptions.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 10 : 9} className="py-12 text-center text-slate-500">
                        No coupon redemptions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    redemptions.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {new Date(r.redeemedAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">{r.invoiceNo}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-[#8A652F]">{r.couponCode}</span>
                          <div className="text-[10px] text-slate-500">{r.discountPercent}% OFF</div>
                        </td>
                        <td className="py-3 px-4">{r.influencerName}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{r.customerName}</div>
                          {r.customerPhone && (
                            <div className="text-[10px] font-mono text-slate-500">{r.customerPhone}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">{r.cashierName}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-800">
                          -{formatMoney(r.discountAppliedRupees)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          {formatMoney(r.billFinalTotalRupees)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              r.status === 'reinstated'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-900 text-[#E8C99B]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            {r.status === 'redeemed' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReinstateTarget(r)
                                  setReinstateReason('')
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer"
                              >
                                Reinstate
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT INFLUENCER */}
      {isInfModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#161210] text-white">
              <h3 className="text-sm font-extrabold">
                {editingInf ? 'Edit Influencer' : 'Add Influencer'}
              </h3>
              <button type="button" onClick={() => setIsInfModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>
            <form onSubmit={handleSaveInfluencer} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Influencer Name *</label>
                <input
                  required
                  value={infForm.name}
                  onChange={(e) => setInfForm({ ...infForm, name: e.target.value })}
                  placeholder="e.g. Arun Style"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Instagram Username</label>
                  <input
                    value={infForm.instagramUsername}
                    onChange={(e) => setInfForm({ ...infForm, instagramUsername: e.target.value })}
                    placeholder="@arun_style"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
                  <input
                    value={infForm.phone}
                    onChange={(e) => setInfForm({ ...infForm, phone: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Social Profile URL</label>
                <input
                  value={infForm.socialProfileUrl}
                  onChange={(e) => setInfForm({ ...infForm, socialProfileUrl: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={infForm.notes}
                  onChange={(e) => setInfForm({ ...infForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Status</label>
                <select
                  value={infForm.status}
                  onChange={(e) => setInfForm({ ...infForm, status: e.target.value as 'active' | 'inactive' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsInfModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#161210] text-[#E8C99B] font-bold cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Influencer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW INFLUENCER PROFILE */}
      {viewingInfProfile && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#161210] text-white sticky top-0">
              <div>
                <h3 className="text-base font-extrabold">{viewingInfProfile.name}</h3>
                <p className="text-[11px] text-[#E8C99B]">
                  {viewingInfProfile.instagramUsername || 'ALAN Influencer Partner'}
                  {viewingInfProfile.phone ? ` • ${viewingInfProfile.phone}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setViewingInfProfile(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>
            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Total Redemptions</div>
                  <div className="text-lg font-extrabold text-slate-900">{viewingInfProfile.totalRedemptions}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Sales Generated</div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {formatMoney(viewingInfProfile.totalSalesGeneratedRupees)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Discounts Given</div>
                  <div className="text-lg font-extrabold text-[#8A652F]">
                    {formatMoney(viewingInfProfile.totalDiscountsProvidedRupees)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Offers</div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {viewingInfProfile.activeOffers} Active / {viewingInfProfile.expiredOffers} Exp
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-2">Associated Coupons</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3">Code</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Discount</th>
                        <th className="py-2 px-3">Usage</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(viewingInfProfile.coupons || []).map((c: any) => (
                        <tr key={c.id}>
                          <td className="py-2 px-3 font-mono font-bold">{c.couponCode}</td>
                          <td className="py-2 px-3 capitalize">{c.couponType}</td>
                          <td className="py-2 px-3">{c.discountPercent}%</td>
                          <td className="py-2 px-3 font-mono">
                            {c.redemptionCount}/{c.maxRedemptions}
                          </td>
                          <td className="py-2 px-3">{c.displayStatus}</td>
                        </tr>
                      ))}
                      {(viewingInfProfile.coupons || []).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-400">
                            No coupons linked yet
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-2">Redemption History</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3">Invoice</th>
                        <th className="py-2 px-3">Coupon</th>
                        <th className="py-2 px-3">Customer</th>
                        <th className="py-2 px-3">Discount</th>
                        <th className="py-2 px-3">Bill Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(viewingInfProfile.redemptions || []).map((r: any) => (
                        <tr key={r.id}>
                          <td className="py-2 px-3 font-mono">{r.invoiceNo}</td>
                          <td className="py-2 px-3 font-mono">{r.couponCode}</td>
                          <td className="py-2 px-3">{r.customerName}</td>
                          <td className="py-2 px-3">-{formatMoney(r.discountAppliedRupees)}</td>
                          <td className="py-2 px-3 font-bold">{formatMoney(r.billFinalTotalRupees)}</td>
                        </tr>
                      ))}
                      {(viewingInfProfile.redemptions || []).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-slate-400">
                            No redemptions yet
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT COUPON */}
      {isCouponModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#161210] text-white sticky top-0 z-10">
              <h3 className="text-sm font-extrabold">
                {editingCoupon ? `Edit Coupon (${editingCoupon.couponCode})` : 'Create ALAN Coupon'}
              </h3>
              <button type="button" onClick={() => setIsCouponModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="p-6 space-y-4 text-xs">
              {!editingCoupon && (
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() =>
                      setCouponForm({
                        ...couponForm,
                        couponType: 'public',
                        maxRedemptions: 50,
                        onePerCustomer: false,
                      })
                    }
                    className={`py-2 rounded-lg font-bold cursor-pointer ${
                      couponForm.couponType === 'public'
                        ? 'bg-[#161210] text-[#E8C99B] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Public Coupon (Reusable e.g. ARUN10)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCouponForm({
                        ...couponForm,
                        couponType: 'exclusive',
                        couponCode: generatePreviewCode('exclusive'),
                        maxRedemptions: 1,
                        onePerCustomer: true,
                      })
                    }
                    className={`py-2 rounded-lg font-bold cursor-pointer ${
                      couponForm.couponType === 'exclusive'
                        ? 'bg-[#161210] text-[#E8C99B] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Exclusive Coupon (Single-Use e.g. ALAN-X7K9P2)
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Coupon Name *</label>
                  <input
                    required
                    value={couponForm.couponName}
                    onChange={(e) => setCouponForm({ ...couponForm, couponName: e.target.value })}
                    placeholder="e.g. Arun Reel Special 10%"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Coupon Code</label>
                  <div className="flex gap-1.5">
                    <input
                      disabled={Boolean(editingCoupon)}
                      value={couponForm.couponCode}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, couponCode: e.target.value.toUpperCase() })
                      }
                      placeholder={
                        couponForm.couponType === 'exclusive' ? 'ALAN-X7K9P2' : 'ARUN10'
                      }
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase disabled:bg-slate-100"
                    />
                    {!editingCoupon && (
                      <button
                        type="button"
                        onClick={() =>
                          setCouponForm({
                            ...couponForm,
                            couponCode: generatePreviewCode(couponForm.couponType),
                          })
                        }
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Associated Influencer (Optional)</label>
                  <select
                    disabled={Boolean(editingCoupon)}
                    value={couponForm.influencerId}
                    onChange={(e) => setCouponForm({ ...couponForm, influencerId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    <option value="">Store General / None</option>
                    {influencers.map((inf) => (
                      <option key={inf.id} value={inf.id}>
                        {inf.name} {inf.instagramUsername ? `(${inf.instagramUsername})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Discount Percentage (1–100%) *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={couponForm.discountPercent}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, discountPercent: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Min Purchase Amount (₹ Optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.minPurchaseRupees}
                    onChange={(e) => setCouponForm({ ...couponForm, minPurchaseRupees: e.target.value })}
                    placeholder="No minimum"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Max Discount Amount (₹ Optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.maxDiscountRupees}
                    onChange={(e) => setCouponForm({ ...couponForm, maxDiscountRupees: e.target.value })}
                    placeholder="No cap"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    disabled={Boolean(editingCoupon)}
                    value={couponForm.startsAt}
                    onChange={(e) => setCouponForm({ ...couponForm, startsAt: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiry Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponForm.expiresAt}
                    onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Max Redemptions</label>
                  <input
                    type="number"
                    min={1}
                    disabled={couponForm.couponType === 'exclusive'}
                    value={couponForm.couponType === 'exclusive' ? 1 : couponForm.maxRedemptions}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, maxRedemptions: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status</label>
                  <select
                    value={couponForm.status}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Disabled / Inactive</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={couponForm.onePerCustomer}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, onePerCustomer: e.target.checked })
                      }
                    />
                    <span className="font-medium text-slate-700">
                      One redemption per customer (requires mobile at billing)
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={couponForm.allowStacking}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, allowStacking: e.target.checked })
                      }
                    />
                    <span className="font-medium text-slate-700">
                      Allow combining with manual discounts
                    </span>
                  </label>
                </div>

                {couponForm.couponType === 'exclusive' && !editingCoupon && (
                  <div className="sm:col-span-2 p-3.5 bg-[#FAF6EE] border border-[#C89B62]/50 rounded-xl space-y-2.5">
                    <div className="font-bold text-[#5C411C]">
                      Optional: Assign Exclusive Coupon to Specific Customer
                    </div>
                    <select
                      value={couponForm.assignedCustomerId}
                      onChange={(e) => {
                        const cid = e.target.value
                        const c = customers.find((item) => item.id === cid)
                        setCouponForm({
                          ...couponForm,
                          assignedCustomerId: cid,
                          assignedCustomerName: c ? c.name : couponForm.assignedCustomerName,
                          assignedCustomerPhone: c ? c.phone : couponForm.assignedCustomerPhone,
                        })
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="">Any customer with code (Single-use)</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.phone}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={couponForm.assignedCustomerName}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, assignedCustomerName: e.target.value })
                        }
                        placeholder="Winner Name (optional)"
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        value={couponForm.assignedCustomerPhone}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, assignedCustomerPhone: e.target.value })
                        }
                        placeholder="Customer Mobile (optional)"
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCouponModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#161210] text-[#E8C99B] font-bold cursor-pointer"
                >
                  {submitting ? 'Saving...' : editingCoupon ? 'Save Coupon' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: OPTIONAL COUPON QR CODE */}
      {qrModalCoupon && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm shadow-2xl overflow-hidden text-center">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#161210] text-white">
              <span className="text-xs font-extrabold tracking-wide text-[#E8C99B]">
                ALAN COUPON PASS
              </span>
              <button type="button" onClick={() => setQrModalCoupon(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="font-extrabold text-lg text-[#111827]">{qrModalCoupon.discountPercent}% OFF</div>
              <div className="text-slate-500">
                {qrModalCoupon.couponName}
                {qrModalCoupon.influencerName ? ` • ${qrModalCoupon.influencerName}` : ''}
              </div>
              {qrModalDataUrl && (
                <img
                  src={qrModalDataUrl}
                  alt={qrModalCoupon.couponCode}
                  className="w-48 h-48 mx-auto rounded-xl border border-slate-200"
                />
              )}
              <div className="font-mono font-extrabold text-base text-[#111827] bg-slate-100 py-2 rounded-xl">
                {qrModalCoupon.couponCode}
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#FAF6EE] border border-[#C89B62]/40 rounded-xl px-2.5 py-1.5 text-[11px] text-[#6E4E21]">
                <span className="truncate font-mono">{buildCouponShareUrl(qrModalCoupon.couponCode)}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildCouponShareUrl(qrModalCoupon.couponCode))
                    toast.success('Copied discount link')
                  }}
                  className="font-bold underline shrink-0 cursor-pointer"
                >
                  Copy Link
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Scanning opens the ALAN Coupon Pass link on a phone and validates cleanly at POS billing.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(qrModalCoupon.couponCode)
                    toast.success('Copied code')
                  }}
                  className="py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Code
                </button>
                <button
                  type="button"
                  onClick={() => downloadBrandedCouponQrPng(qrModalCoupon)}
                  className="py-2 rounded-xl bg-[#161210] text-[#E8C99B] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download QR
                </button>
                <button
                  type="button"
                  onClick={() => handleShareCoupon(qrModalCoupon)}
                  className="py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintCoupon(qrModalCoupon)}
                  className="py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: AUDITED COUPON REINSTATEMENT (FOR REFUNDS) */}
      {reinstateTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#161210] text-white">
              <h3 className="text-sm font-extrabold">
                Audited Coupon Reinstatement — {reinstateTarget.couponCode}
              </h3>
              <button type="button" onClick={() => setReinstateTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-300" />
              </button>
            </div>
            <form onSubmit={handleReinstate} className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">
                Restores 1 usage credit for invoice <strong>{reinstateTarget.invoiceNo}</strong> with a permanent audit entry.
              </p>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Audit Reason *</label>
                <input
                  required
                  value={reinstateReason}
                  onChange={(e) => setReinstateReason(e.target.value)}
                  placeholder="e.g. Full invoice refund processed by Admin"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReinstateTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#161210] text-[#E8C99B] font-bold cursor-pointer"
                >
                  Confirm Reinstate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
