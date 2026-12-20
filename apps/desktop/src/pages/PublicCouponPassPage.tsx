import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Check, CheckCircle2, Clock, Copy, ShieldX, Sparkles, Store, Ticket } from 'lucide-react'
import alanLogoImg from '../assets/alan-logo-white.png'
import { buildCouponShareUrl, couponsApi, extractCouponCode } from '../services/api/apiClient'

interface PublicCouponPassProps {
  couponCode: string
}

export const PublicCouponPassPage: React.FC<PublicCouponPassProps> = ({ couponCode }) => {
  const normalizedCode = extractCouponCode(couponCode)
  const [loading, setLoading] = useState(true)
  const [coupon, setCoupon] = useState<any | null>(null)
  const [error, setError] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    couponsApi
      .getPublicCoupon(normalizedCode)
      .then((res) => {
        if (!active) return
        if (res?.success && res.coupon) {
          setCoupon(res.coupon)
        } else {
          setError(res?.error || 'This ALAN coupon was not found.')
        }
      })
      .catch(() => {
        if (!active) return
        setError('Unable to verify coupon details right now. Please try again.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [normalizedCode])

  useEffect(() => {
    if (!coupon?.couponCode) return
    const qrPayload = buildCouponShareUrl(coupon.couponCode)
    QRCode.toDataURL(qrPayload, {
      width: 260,
      margin: 2,
      errorCorrectionLevel: 'M',
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [coupon?.couponCode])

  const handleCopy = () => {
    if (!coupon?.couponCode) return
    navigator.clipboard?.writeText(coupon.couponCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const statusConfig = (status?: string) => {
    switch (status) {
      case 'Active':
        return {
          label: 'Active — Ready to Redeem In-Store',
          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          icon: CheckCircle2,
        }
      case 'Scheduled':
        return {
          label: 'Scheduled — Coming Soon',
          cls: 'bg-sky-50 text-sky-800 border-sky-200',
          icon: Clock,
        }
      case 'Redeemed':
        return {
          label: 'Already Redeemed',
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
          icon: Ticket,
        }
      case 'Limit reached':
        return {
          label: 'Redemption Limit Reached',
          cls: 'bg-orange-50 text-orange-800 border-orange-200',
          icon: ShieldX,
        }
      case 'Expired':
        return {
          label: 'Offer Expired',
          cls: 'bg-rose-50 text-rose-800 border-rose-200',
          icon: ShieldX,
        }
      default:
        return {
          label: 'Inactive Offer',
          cls: 'bg-slate-100 text-slate-700 border-slate-200',
          icon: ShieldX,
        }
    }
  }

  const st = statusConfig(coupon?.displayStatus)
  const StatusIcon = st.icon

  return (
    <div className="min-h-screen bg-[#0D1117] text-slate-900 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#2C231D] shadow-2xl overflow-hidden">
        {/* Top ALAN Dark Charcoal & Champagne Header */}
        <div className="bg-[#161210] px-6 py-6 text-center relative overflow-hidden">
          <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-[#261E19] border border-[#C89B62]/40 p-2 flex items-center justify-center">
            <img src={alanLogoImg} alt="ALAN" className="w-full h-full object-contain" />
          </div>
          <div className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#E8C99B]">
            ALAN • IN-STORE PRIVILEGE PASS
          </div>
        </div>

        <div className="p-6 space-y-5 text-center">
          {loading ? (
            <div className="py-12 space-y-3">
              <div className="w-10 h-10 border-4 border-[#C89B62] border-t-transparent rounded-full animate-spin mx-auto" />
              <div className="text-xs font-semibold text-slate-500">Checking coupon details...</div>
            </div>
          ) : error || !coupon ? (
            <div className="py-8 space-y-3">
              <ShieldX className="w-12 h-12 text-rose-500 mx-auto" />
              <h1 className="text-lg font-extrabold text-[#111827]">Invalid Coupon Link</h1>
              <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
            </div>
          ) : (
            <>
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${st.cls}`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                <span>{st.label}</span>
              </div>

              <div>
                <div className="text-4xl font-black tracking-tight text-[#111827]">
                  {coupon.discountPercent}% OFF
                </div>
                <div className="text-sm font-bold text-[#6E4E21] mt-1">{coupon.couponName}</div>
                {coupon.influencerName && (
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 mt-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#C89B62]" />
                    <span>Partner Offer with {coupon.influencerName}</span>
                  </div>
                )}
                {coupon.assignedToFirstName && (
                  <div className="text-[11px] font-semibold text-slate-500 mt-1">
                    Reserved for: {coupon.assignedToFirstName}
                  </div>
                )}
              </div>

              {qrDataUrl && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 inline-block">
                  <img
                    src={qrDataUrl}
                    alt={coupon.couponCode}
                    className="w-44 h-44 mx-auto rounded-lg"
                  />
                </div>
              )}

              <div className="bg-[#FAF6EE] border border-[#C89B62]/50 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="text-left">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A652F]">
                    Coupon Code
                  </div>
                  <div className="font-mono font-black text-xl text-[#111827] tracking-wider">
                    {coupon.couponCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3.5 py-2 rounded-xl bg-[#161210] text-[#E8C99B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Offer Type</span>
                  <span className="font-bold text-[#111827]">
                    {coupon.couponType === 'exclusive' ? 'Exclusive Single-Use' : 'Public Store Offer'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Valid Until</span>
                  <span className="font-bold text-[#111827]">
                    {new Date(coupon.expiresAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                {coupon.minPurchaseRupees > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Minimum Purchase</span>
                    <span className="font-bold text-[#111827]">₹{coupon.minPurchaseRupees}</span>
                  </div>
                )}
                {coupon.maxDiscountRupees !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Maximum Discount</span>
                    <span className="font-bold text-[#111827]">₹{coupon.maxDiscountRupees}</span>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2.5 text-left bg-slate-900 text-slate-200 rounded-2xl p-3.5 text-[11px] leading-relaxed">
                <Store className="w-4 h-4 text-[#E8C99B] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">How to claim in-store:</strong> Show this QR pass or mention code{' '}
                  <span className="font-mono font-bold text-[#E8C99B]">{coupon.couponCode}</span> to the cashier at ALAN billing before payment.
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
