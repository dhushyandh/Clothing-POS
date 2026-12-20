import React, { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  BarChart3,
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
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import alanLogoImg from '../assets/alan-logo.png'
import { couponsApi } from '../services/api/apiClient'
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


const fieldClass = 'w-full min-w-0 min-h-12 rounded-xl border border-[#ded8ce] bg-[#faf9f7] px-3 text-base text-[#25211e] outline-none focus:ring-2 focus:ring-[#b9966d]/50'
const secondaryButton = 'inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 rounded-xl border border-[#ded8ce] bg-white text-sm font-semibold text-[#39312b] hover:bg-[#f7f4ef] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7546]'
const primaryButton = 'inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 rounded-xl bg-[#24201d] text-white text-sm font-semibold hover:bg-[#3b332c] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7546]'

function formatDate(value: string, withTime = false) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
}

function safeExternalUrl(value?: string): string | undefined {
  try { const url = new URL(value || ''); return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined } catch { return undefined }
}

function escapeHtml(value: unknown) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return String(value ?? '').replace(/[&<>"']/g, c => entities[c] || c)
}

async function copyText(value: string, message: string) {
  try { await navigator.clipboard.writeText(value); toast.success(message) } catch { toast.error('Could not copy. Please select the code manually.') }
}

function Status({ value }: { value: string }) {
  return <span className={'shrink-0 text-[11px] sm:text-xs font-semibold rounded-full border px-2.5 py-1 ' + (STATUS_BADGE[value] || 'bg-stone-100 text-stone-700 border-stone-200')}>{value}</span>
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0"><p className="text-xs text-stone-500 font-medium">{label}</p><p className="mt-1 font-semibold text-sm break-words tabular-nums">{value}</p></div>
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0 rounded-2xl bg-white border border-[#e7e1d9] p-4 sm:p-5"><p className="text-sm text-stone-600 font-medium">{label}</p><p className="text-2xl sm:text-[28px] leading-tight font-bold mt-2 tabular-nums break-words">{value}</p></div>
}

export const InfluencersPage: React.FC = () => {
  const { currentUser, serverAuthenticated, logout } = useAuthStore()
  const { customers } = usePosStore()
  const isAdmin = currentUser?.role === 'Admin'

  const [subTab, setSubTab] = useState<SubTab>('influencers')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [influencerOptions, setInfluencerOptions] = useState<any[]>([])
  const requestVersion = useRef(0)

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
  const qrRequest = useRef(0)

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
    const request = ++requestVersion.current
    if (!serverAuthenticated) {
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError('')
    try {
      const [infRes, cpnRes, rdmRes, allInfRes] = await Promise.all([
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
        couponsApi.listInfluencers(),
      ])

      if (request !== requestVersion.current) return
      if (![infRes, cpnRes, rdmRes, allInfRes].every(r => r?.success)) throw new Error('Unable to load live data. Please retry.')
      setInfluencerOptions(allInfRes.influencers || [])
      if (infRes?.success) setInfluencers(infRes.influencers || [])
      if (cpnRes?.success) {
        setCoupons(cpnRes.coupons || [])
        if (cpnRes.summary) setSummary(cpnRes.summary)
      }
      if (rdmRes?.success) setRedemptions(rdmRes.redemptions || [])
    } catch (err: any) {
      if (request === requestVersion.current) setLoadError(err?.message || 'Failed to load influencer & coupon data')
    } finally {
      if (request === requestVersion.current) setLoading(false)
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
    const timer = window.setTimeout(() => { void loadData() }, 250)
    return () => { window.clearTimeout(timer); requestVersion.current++ }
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
    } catch (err: any) {
      toast.error(err?.message || 'Request failed. Please try again.')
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
    if (new Date(couponForm.expiresAt).getTime() <= new Date(couponForm.startsAt).getTime()) { toast.error('Expiry must be after the start date'); return }
    setSubmitting(true)
    try {
      const payload = {
        couponName: couponForm.couponName.trim(),
        couponCode: couponForm.couponType === 'exclusive' && !editingCoupon ? undefined : couponForm.couponCode.trim() || undefined,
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
    } catch (err: any) {
      toast.error(err?.message || 'Request failed. Please try again.')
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
    const request = ++qrRequest.current
    setQrModalDataUrl('')
    setQrModalCoupon(c)
    try {
      // Optional QR encodes ONLY the same unified coupon identifier
      const url = await QRCode.toDataURL(c.couponCode, {
        width: 260,
        margin: 2,
        errorCorrectionLevel: 'M',
      })
      if (request === qrRequest.current) setQrModalDataUrl(url)
    } catch {
      if (request === qrRequest.current) { setQrModalDataUrl(''); toast.error('Could not generate QR. You can still use the coupon code.') }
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

    const qrUrl = await QRCode.toDataURL(c.couponCode, { width: 320, margin: 2 })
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
    const shareText = `ALAN Offer: Use code ${c.couponCode} for ${c.discountPercent}% OFF in-store! Valid till ${new Date(c.expiresAt).toLocaleDateString('en-IN')}.`
    if (navigator.share) {
      try {
        await navigator.share({ title: `ALAN Coupon ${c.couponCode}`, text: shareText })
        return
      } catch {
        // fallback to clipboard
      }
    }
    await copyText(shareText, 'Coupon share message copied')
  }

  const handlePrintCoupon = (c: any) => {
    const w = window.open('', '_blank', 'width=420,height=560')
    if (!w) {
      toast.error('Pop-up blocked. Allow pop-ups to print coupon.')
      return
    }
    w.document.write(`
      <html><head><title>ALAN Coupon - ${escapeHtml(c.couponCode)}</title></head>
      <body style="font-family: sans-serif; text-align: center; padding: 24px;">
        <h2 style="margin: 0 0 6px;">ALAN</h2>
        <div style="font-size: 12px; color: #555; margin-bottom: 12px;">STORE COUPON</div>
        <div style="font-size: 32px; font-weight: 800; margin-bottom: 8px;">${escapeHtml(c.discountPercent)}% OFF</div>
        ${c.influencerName ? `<div style="font-size: 13px; margin-bottom: 10px;">Influencer: <b>${escapeHtml(c.influencerName)}</b></div>` : ''}
        ${qrModalDataUrl ? `<img src="${qrModalDataUrl}" style="width: 180px; height: 180px; margin: 10px auto; display: block;" />` : ''}
        <div style="font-family: monospace; font-size: 22px; font-weight: 800; border: 2px dashed #111; padding: 8px 14px; display: inline-block; margin-top: 8px;">
          ${escapeHtml(c.couponCode)}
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
    } catch (err: any) {
      toast.error(err?.message || 'Request failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const actionDisabled = !serverAuthenticated || submitting
  const filtered = subTab === 'influencers' ? influencers : subTab === 'coupons' ? coupons : redemptions
  const hasFilters = Boolean(subTab === 'influencers' ? infSearch || infStatusFilter : subTab === 'coupons' ? couponSearch || couponStatusFilter || couponInfluencerFilter || fromDate || toDate : redemptionSearch || couponInfluencerFilter)
  const clearFilters = () => {
    if (subTab === 'influencers') { setInfSearch(''); setInfStatusFilter('') }
    else if (subTab === 'coupons') { setCouponSearch(''); setCouponStatusFilter(''); setCouponInfluencerFilter(''); setFromDate(''); setToDate('') }
    else { setRedemptionSearch(''); setCouponInfluencerFilter('') }
  }

  return (
    <div className="min-w-0 w-full max-w-[1600px] mx-auto p-3 sm:p-6 xl:p-8 space-y-5 sm:space-y-6 text-[#25211e]">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[32px] leading-tight font-bold tracking-tight">Influencers &amp; coupons</h1>
          <p className="mt-1.5 text-sm text-stone-600">Manage partnerships, store offers and redemptions.</p>
        </div>
        <div className="flex w-full sm:w-auto gap-2 items-center">
          <button type="button" onClick={loadData} disabled={loading || !serverAuthenticated} className={secondaryButton + ' shrink-0'} aria-label="Refresh data" title="Refresh data">
            <RefreshCw className={'size-[18px] ' + (loading ? 'animate-spin' : '')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {isAdmin && (
            <button type="button" disabled={actionDisabled} onClick={subTab === 'influencers' ? openAddInfluencer : () => openCreateCoupon()} className={primaryButton + ' flex-1 sm:flex-none'}>
              {subTab === 'influencers' ? <UserPlus className="size-5" /> : <Plus className="size-5" />}
              {subTab === 'influencers' ? 'Add influencer' : 'Create coupon'}
            </button>
          )}
        </div>
      </header>

      {!serverAuthenticated && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-sm">
          <ShieldAlert className="size-5 text-amber-800 shrink-0" />
          <div className="flex-1"><p className="font-semibold text-amber-950">Online session required</p><p className="mt-1 text-amber-900">Sign in online to manage live coupons and influencer data.</p></div>
          <button type="button" onClick={() => logout()} className={secondaryButton}>Sign in again</button>
        </section>
      )}

      <nav aria-label="Influencer management sections" className="grid grid-cols-3 rounded-2xl bg-white border border-[#e7e1d9] p-1.5 gap-1 sm:max-w-[640px]">
        {([{ id: 'influencers', label: 'Influencers', icon: Users }, { id: 'coupons', label: 'Coupons', icon: Ticket }, { id: 'redemptions', label: 'History', icon: BarChart3 }] as const).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={subTab === id} onClick={() => setSubTab(id)}
            className={'min-w-0 min-h-12 px-1 sm:px-4 rounded-xl flex items-center justify-center gap-1.5 text-[12px] sm:text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7546] ' + (subTab === id ? 'bg-[#24201d] text-white' : 'text-stone-600 hover:bg-stone-100')}>
            <Icon className="size-[17px] shrink-0" /><span>{label}</span>
          </button>
        ))}
      </nav>

      {serverAuthenticated && (
        <>
          {subTab === 'coupons' && (
            <section aria-label="Coupon performance" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3">
              <div className="col-span-2 md:col-span-1 rounded-2xl bg-[#24201d] text-white p-4 sm:p-5 min-w-0">
                <div className="text-sm text-[#e4c9a5] font-medium">Sales generated</div>
                <div className="text-2xl sm:text-[28px] font-bold mt-2 tabular-nums break-words">{formatMoney(summary.totalSalesGeneratedRupees)}</div>
              </div>
              <Metric label="Active coupons" value={summary.activeCoupons} />
              <Metric label="Redeemed coupons" value={summary.redeemedCoupons} />
              <Metric label="Expired coupons" value={summary.expiredCoupons} />
              <Metric label="Discounts given" value={formatMoney(summary.totalDiscountsProvidedRupees)} />
            </section>
          )}

          <section className="bg-white border border-[#e7e1d9] rounded-2xl p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-5 text-stone-400 pointer-events-none" />
                <input aria-label={'Search ' + subTab} value={subTab === 'influencers' ? infSearch : subTab === 'coupons' ? couponSearch : redemptionSearch}
                  onChange={e => subTab === 'influencers' ? setInfSearch(e.target.value) : subTab === 'coupons' ? setCouponSearch(e.target.value) : setRedemptionSearch(e.target.value)}
                  placeholder={subTab === 'influencers' ? 'Name, username or mobile' : subTab === 'coupons' ? 'Search coupon code or name' : 'Search invoice or customer'}
                  className={fieldClass + ' pl-11'} />
              </div>
              {subTab === 'influencers' && (
                <select aria-label="Influencer status" value={infStatusFilter} onChange={e => setInfStatusFilter(e.target.value)} className={fieldClass + ' sm:w-44'}>
                  <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
                </select>
              )}
              {subTab === 'coupons' && (
                <select aria-label="Coupon status" value={couponStatusFilter} onChange={e => setCouponStatusFilter(e.target.value)} className={fieldClass + ' sm:w-44'}>
                  <option value="">All statuses</option>{Object.keys(STATUS_BADGE).map(status => <option key={status}>{status}</option>)}
                </select>
              )}
              {subTab !== 'influencers' && (
                <select aria-label="Filter by influencer" value={couponInfluencerFilter} onChange={e => setCouponInfluencerFilter(e.target.value)} className={fieldClass + ' sm:w-44'}>
                  <option value="">All influencers</option>{influencerOptions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              )}
            </div>
            {subTab === 'coupons' && (
              <details className="group rounded-xl bg-[#f7f5f2] px-3 py-2">
                <summary className="cursor-pointer py-1.5 text-sm font-semibold text-stone-700">Date range {fromDate || toDate ? '· Applied' : ''}</summary>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <label className="text-sm font-medium min-w-0">From<input aria-label="From date" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} max={toDate || undefined} className={fieldClass + ' mt-1 bg-white'} /></label>
                  <label className="text-sm font-medium min-w-0">To<input aria-label="To date" type="date" value={toDate} onChange={e => setToDate(e.target.value)} min={fromDate || undefined} className={fieldClass + ' mt-1 bg-white'} /></label>
                </div>
              </details>
            )}
            <div className="flex items-center justify-between gap-2 text-sm text-stone-500" aria-live="polite">
              <span>{loading ? 'Updating…' : filtered.length + ' ' + (subTab === 'redemptions' ? 'redemptions' : subTab)}</span>
              {hasFilters && <button type="button" onClick={clearFilters} className="min-h-9 px-2 font-semibold text-[#79552c] hover:underline">Clear filters</button>}
            </div>
          </section>
          {loadError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 flex flex-wrap items-center justify-between gap-2"><span>{loadError}</span><button type="button" className={secondaryButton} onClick={loadData}>Retry</button></div>}
          {loading && filtered.length === 0 ? (
            <div role="status" className="flex items-center justify-center gap-3 p-12 bg-white rounded-2xl border border-[#e7e1d9] text-sm text-stone-600"><RefreshCw className="size-5 animate-spin" /> Loading records…</div>
          ) : !loadError && filtered.length === 0 ? (
            <section className="bg-white border border-dashed border-[#d9d0c4] rounded-2xl text-center py-12 px-5">
              <div className="mx-auto size-14 bg-[#f5eee5] rounded-2xl flex items-center justify-center text-[#805c33]">{subTab === 'influencers' ? <Users className="size-7" /> : <Ticket className="size-7" />}</div>
              <h2 className="mt-4 text-lg font-semibold">{hasFilters ? 'No matching records' : subTab === 'influencers' ? 'No influencers yet' : subTab === 'coupons' ? 'No coupons yet' : 'No redemptions yet'}</h2>
              <p className="text-sm text-stone-500 mt-1">{hasFilters ? 'Try another search or clear the filters.' : subTab === 'redemptions' ? 'Completed coupon sales will appear here.' : 'Create your first record to get started.'}</p>
              {hasFilters ? <button type="button" className={secondaryButton + ' mt-4'} onClick={clearFilters}>Clear filters</button> : isAdmin && subTab !== 'redemptions' && <button type="button" className={primaryButton + ' mt-4'} onClick={subTab === 'influencers' ? openAddInfluencer : () => openCreateCoupon()}><Plus className="size-4" />{subTab === 'influencers' ? 'Add influencer' : 'Create coupon'}</button>}
            </section>
          ) : null}

          {subTab === 'influencers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4">
              {influencers.map(inf => (
                <article key={inf.id} className="min-w-0 bg-white border border-[#e7e1d9] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <div className="size-12 rounded-full bg-[#efe5d9] text-[#755333] flex items-center justify-center text-lg font-bold shrink-0">{String(inf.name || '?').trim().split(/\s+/).slice(0,2).map((v:string)=>v[0]).join('').toUpperCase()}</div>
                    <div className="flex-1 min-w-0"><h2 className="font-semibold text-lg leading-tight break-words">{inf.name}</h2><p className="mt-1 text-sm text-stone-500 break-all">{inf.instagramUsername || inf.phone || 'No contact added'}</p></div>
                    <Status value={inf.status === 'active' ? 'Active' : 'Disabled'} />
                  </div>
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f7f5f2] p-3">
                    <Stat label="Sales generated" value={formatMoney(inf.totalSalesGeneratedRupees)} />
                    <Stat label="Discounts given" value={formatMoney(inf.totalDiscountsProvidedRupees)} />
                    <Stat label="Redemptions" value={inf.totalRedemptions} />
                    <Stat label="Coupons" value={inf.couponsCount} />
                  </div>
                  <div className="flex flex-wrap text-sm gap-x-3 gap-y-1 text-stone-600">
                    <span>{inf.activeOffers} active · {inf.expiredOffers} expired</span>
                    {inf.phone && inf.instagramUsername && <span>{inf.phone}</span>}
                    {safeExternalUrl(inf.socialProfileUrl) && <a href={safeExternalUrl(inf.socialProfileUrl)} target="_blank" rel="noreferrer" className="inline-flex gap-1 items-center text-[#79552c] font-medium">Social profile <ExternalLink className="size-3.5" /></a>}
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button type="button" className={secondaryButton} onClick={() => openInfluencerProfile(inf.id)}><Eye className="size-4"/> Profile</button>
                    {isAdmin && <><button type="button" className={primaryButton} onClick={() => openCreateCoupon(inf.id)}><Plus className="size-4"/> Coupon</button>
                    <button type="button" className={secondaryButton} onClick={() => openEditInfluencer(inf)}><Edit3 className="size-4"/> Edit</button>
                    <button type="button" className={secondaryButton} onClick={() => toggleInfluencerActive(inf)}>{inf.status === 'active' ? 'Deactivate' : 'Activate'}</button></>}
                  </div>
                </article>
              ))}
            </div>
          )}

          {subTab === 'coupons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4">
              {coupons.map(c => {
                const max = Number(c.maxRedemptions) || 1
                const used = Number(c.redemptionCount) || 0
                return <article key={c.id} className="min-w-0 bg-white border border-[#e7e1d9] rounded-2xl overflow-hidden flex flex-col">
                  <div className="p-4 sm:p-5 border-b border-dashed border-[#ded6cb] bg-[#fbf8f3]">
                    <div className="flex justify-between gap-2 items-center"><span className="text-xs font-semibold text-stone-600">{c.couponType === 'exclusive' ? 'Single-use giveaway' : 'Public offer'}</span><Status value={c.displayStatus}/></div>
                    <div className="mt-4 flex gap-3 justify-between items-end">
                      <div className="min-w-0"><div className="text-3xl sm:text-4xl font-bold tracking-tight text-[#302820]">{c.discountPercent}<span className="text-xl">%</span><span className="text-sm font-semibold ml-1">OFF</span></div><h2 className="text-sm font-medium mt-1 break-words">{c.couponName}</h2></div>
                      <div className="min-w-0 max-w-[55%] text-right"><div className="text-xs text-stone-500">Coupon code</div><div className="font-mono font-bold text-sm sm:text-base break-all mt-1">{c.couponCode}</div></div>
                    </div>
                  </div>
                  <div className="p-4 sm:p-5 flex flex-col flex-1 gap-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Stat label="Influencer" value={c.influencerName || 'Store offer'} />
                      <Stat label="Expires" value={formatDate(c.expiresAt)} />
                      {c.minPurchaseRupees > 0 && <Stat label="Minimum purchase" value={formatMoney(c.minPurchaseRupees)} />}
                      {c.maxDiscountRupees != null && <Stat label="Discount cap" value={formatMoney(c.maxDiscountRupees)} />}
                    </div>
                    {c.assignedCustomerName && <p className="text-sm break-words text-stone-600">Assigned to {c.assignedCustomerName} {c.assignedCustomerPhone && '· ' + c.assignedCustomerPhone}</p>}
                    <div>
                      <div className="flex justify-between text-sm"><span className="text-stone-600">Redemptions</span><span className="font-semibold tabular-nums">{used} / {max}</span></div>
                      <div className="h-2 mt-2 rounded-full bg-stone-100 overflow-hidden" role="progressbar" aria-label="Coupon redemptions" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(used,max)}><div className="h-full rounded-full bg-[#9c754b]" style={{width: Math.max(0, Math.min(100, used/max*100))+'%'}} /></div>
                      {c.onePerCustomer && <p className="text-xs mt-1 text-stone-500">One use per customer</p>}
                    </div>
                    <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
                      <button type="button" className={primaryButton} onClick={() => copyText(c.couponCode, 'Coupon code copied')}><Copy className="size-4" /> Copy code</button>
                      <button type="button" className={secondaryButton} onClick={() => openCouponQrModal(c)}><QrCode className="size-4" /> QR &amp; share</button>
                      {isAdmin && <><button type="button" className={secondaryButton} onClick={() => openEditCoupon(c)}><Edit3 className="size-4" /> Edit</button><button type="button" className={secondaryButton} onClick={() => toggleCouponStatus(c)}>{c.status === 'active' ? 'Disable' : 'Enable'}</button></>}
                    </div>
                  </div>
                </article>
              })}
            </div>
          )}

          {subTab === 'redemptions' && (
            <div className="space-y-3">
              {redemptions.map(r => (
                <article key={r.id} className="bg-white border border-[#e7e1d9] rounded-2xl p-4 sm:p-5 min-w-0">
                  <div className="flex justify-between items-start gap-3 flex-wrap">
                    <div className="min-w-0"><h2 className="font-semibold break-all">{r.invoiceNo}</h2><p className="mt-1 text-sm text-stone-500">{formatDate(r.redeemedAt, true)}</p></div>
                    <Status value={r.status === 'reinstated' ? 'Reinstated' : 'Redeemed'} />
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                    <Stat label="Coupon" value={r.couponCode + ' · ' + r.discountPercent + '%'} />
                    <Stat label="Influencer" value={r.influencerName || 'Store offer'} />
                    <Stat label="Customer" value={r.customerName || 'Walk-in'} />
                    <Stat label="Cashier" value={r.cashierName || '—'} />
                    {r.customerPhone && <Stat label="Mobile" value={r.customerPhone} />}
                    <Stat label="Discount" value={'−' + formatMoney(r.discountAppliedRupees)} />
                    <Stat label="Bill total" value={formatMoney(r.billFinalTotalRupees)} />
                  </div>
                  {isAdmin && r.status === 'redeemed' && <button type="button" className={secondaryButton + ' mt-4 w-full sm:w-auto'} onClick={() => { setReinstateTarget(r); setReinstateReason('') }}><RotateCcw className="size-4"/> Reinstate coupon</button>}
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {/* MODAL: ADD / EDIT INFLUENCER */}
      {isInfModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Influencer form" className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200 bg-[#24201d] text-white sticky top-0 z-10 gap-3">
              <h3 className="text-base font-semibold break-words">
                {editingInf ? 'Edit Influencer' : 'Add Influencer'}
              </h3>
              <button type="button" onClick={() => setIsInfModalOpen(false)} aria-label="Close dialog" className="cursor-pointer shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-white/10">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            <form onSubmit={handleSaveInfluencer} className="p-4 sm:p-6 space-y-4 text-sm">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Influencer Name *</label>
                <input
                  required
                  value={infForm.name}
                  onChange={(e) => setInfForm({ ...infForm, name: e.target.value })}
                  placeholder="e.g. Arun Style"
                  className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Instagram Username</label>
                  <input
                    value={infForm.instagramUsername}
                    onChange={(e) => setInfForm({ ...infForm, instagramUsername: e.target.value })}
                    placeholder="@arun_style"
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Mobile Number</label>
                  <input
                    value={infForm.phone}
                    onChange={(e) => setInfForm({ ...infForm, phone: e.target.value })}
                    placeholder="Optional"
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Social Profile URL</label>
                <input
                  value={infForm.socialProfileUrl}
                  onChange={(e) => setInfForm({ ...infForm, socialProfileUrl: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={infForm.notes}
                  onChange={(e) => setInfForm({ ...infForm, notes: e.target.value })}
                  className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Status</label>
                <select
                  value={infForm.status}
                  onChange={(e) => setInfForm({ ...infForm, status: e.target.value as 'active' | 'inactive' })}
                  className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="sticky bottom-0 bg-white flex justify-end gap-2 pt-3 pb-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsInfModalOpen(false)}
                  className="min-h-12 px-4 py-2.5 rounded-xl border border-stone-300 font-semibold cursor-pointer flex-1 sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-12 px-5 py-2.5 rounded-xl bg-[#24201d] text-white font-semibold cursor-pointer flex-1 sm:flex-none disabled:opacity-50"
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
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Influencer profile" className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200 bg-[#24201d] text-white sticky top-0 z-10 gap-3">
              <div>
                <h3 className="text-base font-semibold">{viewingInfProfile.name}</h3>
                <p className="text-xs text-[#E8C99B]">
                  {viewingInfProfile.instagramUsername || 'ALAN Influencer Partner'}
                  {viewingInfProfile.phone ? ` • ${viewingInfProfile.phone}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setViewingInfProfile(null)} aria-label="Close dialog" className="cursor-pointer shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-white/10">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Total Redemptions</div>
                  <div className="text-lg font-semibold text-slate-900">{viewingInfProfile.totalRedemptions}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Sales Generated</div>
                  <div className="text-lg font-semibold text-slate-900">
                    {formatMoney(viewingInfProfile.totalSalesGeneratedRupees)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Discounts Given</div>
                  <div className="text-lg font-semibold text-[#8A652F]">
                    {formatMoney(viewingInfProfile.totalDiscountsProvidedRupees)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">Offers</div>
                  <div className="text-lg font-semibold text-slate-900">
                    {viewingInfProfile.activeOffers} Active / {viewingInfProfile.expiredOffers} Exp
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 mb-2">Associated Coupons</h4>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-sm">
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
                          <td className="py-2 px-3 font-mono font-semibold">{c.couponCode}</td>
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
                <h4 className="font-semibold text-slate-900 mb-2">Redemption History</h4>
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-sm">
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
                          <td className="py-2 px-3 font-semibold">{formatMoney(r.billFinalTotalRupees)}</td>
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
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Coupon form" className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200 bg-[#24201d] text-white sticky top-0 z-10 gap-3">
              <h3 className="text-base font-semibold break-words">
                {editingCoupon ? `Edit Coupon (${editingCoupon.couponCode})` : 'Create ALAN Coupon'}
              </h3>
              <button type="button" onClick={() => setIsCouponModalOpen(false)} aria-label="Close dialog" className="cursor-pointer shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-white/10">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <form onSubmit={handleSaveCoupon} className="p-4 sm:p-4 sm:p-6 space-y-5 text-sm">
              {!editingCoupon && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() =>
                      setCouponForm({
                        ...couponForm,
                        couponType: 'public',
                        couponCode: '',
                        maxRedemptions: 50,
                        onePerCustomer: false,
                      })
                    }
                    className={`min-h-16 px-3 py-3 rounded-lg font-semibold cursor-pointer ${
                      couponForm.couponType === 'public'
                        ? 'bg-[#24201d] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <span className="block">Public coupon</span><span className="block text-xs mt-1 font-normal">Reusable code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCouponForm({
                        ...couponForm,
                        couponType: 'exclusive',
                        couponCode: '',
                        maxRedemptions: 1,
                        onePerCustomer: true,
                      })
                    }
                    className={`min-h-16 px-3 py-3 rounded-lg font-semibold cursor-pointer ${
                      couponForm.couponType === 'exclusive'
                        ? 'bg-[#24201d] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    <span className="block">Exclusive coupon</span><span className="block text-xs mt-1 font-normal">Single-use giveaway</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Coupon Name *</label>
                  <input
                    required
                    value={couponForm.couponName}
                    onChange={(e) => setCouponForm({ ...couponForm, couponName: e.target.value })}
                    placeholder="e.g. Arun Reel Special 10%"
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Coupon Code</label>
                  <div className="flex gap-1.5">
                    <input
                      disabled={Boolean(editingCoupon) || couponForm.couponType === 'exclusive'}
                      value={couponForm.couponCode}
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, couponCode: e.target.value.toUpperCase() })
                      }
                      placeholder={
                        couponForm.couponType === 'exclusive' ? 'Auto-generated on save' : 'ARUN10'
                      }
                      className="flex-1 min-w-0 min-h-12 px-3 py-2.5 text-base border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono uppercase disabled:bg-slate-100"
                    />
                    {!editingCoupon && couponForm.couponType === 'public' && (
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
                  <label className="font-semibold text-slate-700 block mb-1">Associated Influencer (Optional)</label>
                  <select
                    disabled={Boolean(editingCoupon)}
                    value={couponForm.influencerId}
                    onChange={(e) => setCouponForm({ ...couponForm, influencerId: e.target.value })}
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 disabled:bg-slate-100"
                  >
                    <option value="">Store General / None</option>
                    {influencerOptions.map((inf) => (
                      <option key={inf.id} value={inf.id}>
                        {inf.name} {inf.instagramUsername ? `(${inf.instagramUsername})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Discount Percentage (1–100%) *</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[5, 10, 15, 20, 50].map(pct => <button key={pct} type="button" aria-pressed={couponForm.discountPercent === pct} onClick={() => setCouponForm({ ...couponForm, discountPercent: pct })} className={'min-h-9 px-2.5 rounded-lg border text-sm font-semibold ' + (couponForm.discountPercent === pct ? 'bg-[#24201d] text-white border-[#24201d]' : 'bg-white border-stone-200 text-stone-700')}>{pct}%</button>)}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={couponForm.discountPercent}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, discountPercent: Number(e.target.value) })
                    }
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    disabled={Boolean(editingCoupon)}
                    value={couponForm.startsAt}
                    onChange={(e) => setCouponForm({ ...couponForm, startsAt: e.target.value })}
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Expiry Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={couponForm.expiresAt}
                    onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Max Redemptions</label>
                  <input
                    type="number"
                    min={1}
                    disabled={couponForm.couponType === 'exclusive'}
                    value={couponForm.couponType === 'exclusive' ? 1 : couponForm.maxRedemptions}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, maxRedemptions: Number(e.target.value) })
                    }
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Status</label>
                  <select
                    value={couponForm.status}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Disabled / Inactive</option>
                  </select>
                </div>

                <details className="sm:col-span-2 rounded-xl border border-stone-200 bg-[#faf9f7] p-3 sm:p-4" open={editingCoupon ? true : undefined}>
                  <summary className="cursor-pointer py-2 font-semibold text-stone-800">Advanced settings</summary>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Min Purchase Amount (₹ Optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={couponForm.minPurchaseRupees}
                    onChange={(e) => setCouponForm({ ...couponForm, minPurchaseRupees: e.target.value })}
                    placeholder="No minimum"
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Max Discount Amount (₹ Optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={couponForm.maxDiscountRupees}
                    onChange={(e) => setCouponForm({ ...couponForm, maxDiscountRupees: e.target.value })}
                    placeholder="No cap"
                    className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50 font-mono"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={couponForm.couponType === 'exclusive' || couponForm.onePerCustomer}
                      disabled={couponForm.couponType === 'exclusive'}
                      className="size-5 shrink-0 accent-[#79552c]"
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
                      className="size-5 shrink-0 accent-[#79552c]"
                      onChange={(e) =>
                        setCouponForm({ ...couponForm, allowStacking: e.target.checked })
                      }
                    />
                    <span className="font-medium text-slate-700">
                      Allow combining with manual discounts
                    </span>
                  </label>
                </div>

                    <label className="sm:col-span-2 block font-medium text-stone-700">Notes (optional)
                      <textarea rows={2} value={couponForm.notes} onChange={e => setCouponForm({ ...couponForm, notes: e.target.value })} className={fieldClass + ' mt-1 py-3'} />
                    </label>
                  </div>
                </details>

                {couponForm.couponType === 'exclusive' && !editingCoupon && (
                  <div className="sm:col-span-2 p-3.5 bg-[#FAF6EE] border border-[#C89B62]/50 rounded-xl space-y-2.5">
                    <div className="font-semibold text-[#5C411C]">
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
                          assignedCustomerName: c ? c.name : '',
                          assignedCustomerPhone: c ? c.phone : '',
                        })
                      }}
                      className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl"
                    >
                      <option value="">Any customer with code (Single-use)</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.phone}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        disabled={Boolean(couponForm.assignedCustomerId)}
                        value={couponForm.assignedCustomerName}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, assignedCustomerName: e.target.value })
                        }
                        placeholder="Winner Name (optional)"
                        className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl"
                      />
                      <input
                        disabled={Boolean(couponForm.assignedCustomerId)}
                        inputMode="tel"
                        value={couponForm.assignedCustomerPhone}
                        onChange={(e) =>
                          setCouponForm({ ...couponForm, assignedCustomerPhone: e.target.value })
                        }
                        placeholder="Customer Mobile (optional)"
                        className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 bg-white flex justify-end gap-2 pt-3 pb-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCouponModalOpen(false)}
                  className="min-h-12 px-4 py-2.5 rounded-xl border border-stone-300 font-semibold cursor-pointer flex-1 sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-12 px-5 py-2.5 rounded-xl bg-[#24201d] text-white font-semibold cursor-pointer flex-1 sm:flex-none disabled:opacity-50"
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
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Coupon QR and sharing" className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-sm max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl text-center">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-[#24201d] text-white sticky top-0 z-10 gap-3">
              <span className="text-sm font-semibold tracking-wide text-[#E8C99B]">
                ALAN COUPON PASS
              </span>
              <button type="button" onClick={() => { qrRequest.current++; setQrModalCoupon(null) }} aria-label="Close dialog" className="cursor-pointer shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-white/10">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-4 text-sm">
              <div className="font-semibold text-lg text-[#111827]">{qrModalCoupon.discountPercent}% OFF</div>
              <div className="text-slate-500">
                {qrModalCoupon.couponName}
                {qrModalCoupon.influencerName ? ` • ${qrModalCoupon.influencerName}` : ''}
              </div>
              {qrModalDataUrl && (
                <img
                  src={qrModalDataUrl}
                  alt={qrModalCoupon.couponCode}
                  className="w-44 h-44 sm:w-48 sm:h-48 max-w-full mx-auto rounded-xl border border-slate-200"
                />
              )}
              <div className="font-mono font-semibold text-base text-[#111827] bg-slate-100 min-h-11 py-2 rounded-xl">
                {qrModalCoupon.couponCode}
              </div>
              <p className="text-xs text-slate-500">
                Show this QR or tell the cashier the code. Valid until {formatDate(qrModalCoupon.expiresAt, true)}.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    void copyText(qrModalCoupon.couponCode, 'Coupon code copied')
                  }}
                  className="min-h-11 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Code
                </button>
                <button
                  type="button"
                  onClick={() => downloadBrandedCouponQrPng(qrModalCoupon)}
                  className="min-h-11 py-2 rounded-xl bg-[#24201d] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download QR
                </button>
                <button
                  type="button"
                  onClick={() => handleShareCoupon(qrModalCoupon)}
                  className="min-h-11 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintCoupon(qrModalCoupon)}
                  className="min-h-11 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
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
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Reinstate coupon" className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200 bg-[#24201d] text-white sticky top-0 z-10 gap-3">
              <h3 className="text-base font-semibold break-words">
                Audited Coupon Reinstatement — {reinstateTarget.couponCode}
              </h3>
              <button type="button" onClick={() => setReinstateTarget(null)} aria-label="Close dialog" className="cursor-pointer shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-white/10">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            <form onSubmit={handleReinstate} className="p-4 sm:p-6 space-y-4 text-sm">
              <p className="text-slate-600">
                Restores 1 usage credit for invoice <strong>{reinstateTarget.invoiceNo}</strong> with a permanent audit entry.
              </p>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Audit Reason *</label>
                <input
                  required
                  value={reinstateReason}
                  onChange={(e) => setReinstateReason(e.target.value)}
                  placeholder="e.g. Full invoice refund processed by Admin"
                  className="w-full min-w-0 min-h-12 px-3 py-2.5 text-base bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#b9966d]/50"
                />
              </div>
              <div className="sticky bottom-0 bg-white flex justify-end gap-2 pt-3 pb-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReinstateTarget(null)}
                  className="min-h-12 px-4 py-2.5 rounded-xl border border-stone-300 font-semibold cursor-pointer flex-1 sm:flex-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-12 px-5 py-2.5 rounded-xl bg-[#24201d] text-white font-semibold cursor-pointer flex-1 sm:flex-none disabled:opacity-50"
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

