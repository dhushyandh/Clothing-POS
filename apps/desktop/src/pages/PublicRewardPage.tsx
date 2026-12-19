import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  WifiOff,
} from 'lucide-react'
import alanLogoWhite from '../assets/alan-logo-white.png'
import { rewardsApi } from '../services/api/apiClient'

interface PublicRewardDetails {
  state:
    | 'unclaimed'
    | 'claimed'
    | 'available'
    | 'reserved'
    | 'redeemed'
    | 'expired'
    | 'revoked'
    | 'invalid_link'
    | 'network_error'
  canClaim: boolean
  canShowQr: boolean
  rewardId: string
  rewardCode: string
  campaignId: string
  campaignName: string
  campaignDescription: string
  campaignType: string
  bannerUrl: string
  influencerName: string
  instagramReelUrl: string
  holderName: string
  holderPhoneMasked: string
  instagramUsername: string
  discountType: 'percentage' | 'fixed'
  discountValue: number
  discountLabel: string
  maxDiscountPaise: number | null
  minPurchasePaise: number
  allowStacking: boolean
  termsAndConditions: string
  issuedAt: string
  claimExpiresAt: string
  redeemExpiresAt: string
  claimedAt: string | null
  redeemedAt: string | null
  revokedAt: string | null
  campaignStatus: string
}

interface Props {
  claimToken: string
}

export const PublicRewardPage: React.FC<Props> = ({ claimToken }) => {
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [pageState, setPageState] = useState<PublicRewardDetails['state']>('unclaimed')
  const [errorMsg, setErrorMsg] = useState<string>('')
  const [reward, setReward] = useState<PublicRewardDetails | null>(null)

  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [qrExpiresAt, setQrExpiresAt] = useState<number>(0)
  const [secondsLeft, setSecondsLeft] = useState<number>(60)
  const [qrRefreshing, setQrRefreshing] = useState<boolean>(false)
  const refreshingRef = useRef(false)

  const refreshDynamicQr = useCallback(async () => {
    if (!claimToken || refreshingRef.current) return
    refreshingRef.current = true
    setQrRefreshing(true)
    try {
      const res = await rewardsApi.fetchDynamicQr(claimToken)
      if (res?.success && res.qrToken) {
        const url = await QRCode.toDataURL(res.qrToken, {
          width: 280,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#111111',
            light: '#FFFFFF',
          },
        })
        setQrDataUrl(url)
        const expMs = res.expiresAt ? new Date(res.expiresAt).getTime() : Date.now() + 60_000
        setQrExpiresAt(expMs)
        setSecondsLeft(Math.max(0, Math.ceil((expMs - Date.now()) / 1000)))
      } else if (res?.state) {
        setPageState(res.state)
      }
    } catch {
      // Keep last valid QR until network retry if transient error
    } finally {
      refreshingRef.current = false
      setQrRefreshing(false)
    }
  }, [claimToken])

  const loadReward = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await rewardsApi.getPublicClaim(claimToken)
      if (res?.success && res.reward) {
        setReward(res.reward)
        setPageState(res.reward.state)
        if (res.reward.canShowQr) {
          await refreshDynamicQr()
        }
      } else {
        setReward(null)
        setPageState(res?.state || 'invalid_link')
        setErrorMsg(res?.error || 'This reward link is invalid or unavailable.')
      }
    } catch {
      setPageState('network_error')
      setErrorMsg('Unable to connect to ALAN Reward servers. Check your internet connection and retry.')
    } finally {
      setLoading(false)
    }
  }, [claimToken, refreshDynamicQr])

  useEffect(() => {
    loadReward()
  }, [loadReward])

  // Live 1-second countdown and automatic 60s token refresh before expiry
  useEffect(() => {
    if (!reward?.canShowQr || !qrExpiresAt) return
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((qrExpiresAt - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining <= 4 && !refreshingRef.current) {
        refreshDynamicQr()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [reward?.canShowQr, qrExpiresAt, refreshDynamicQr])

  const handleClaim = async () => {
    if (!claimToken || claiming) return
    setClaiming(true)
    setErrorMsg('')
    try {
      const res = await rewardsApi.claimPublicReward(claimToken)
      if (res?.success && res.reward) {
        setReward(res.reward)
        setPageState(res.reward.state)
        if (res.reward.canShowQr) {
          await refreshDynamicQr()
        }
      } else {
        setPageState(res?.state || 'network_error')
        setErrorMsg(res?.error || 'Unable to activate reward right now.')
      }
    } catch {
      setPageState('network_error')
      setErrorMsg('Network error while activating reward.')
    } finally {
      setClaiming(false)
    }
  }

  const formattedValidity = useMemo(() => {
    if (!reward?.redeemExpiresAt) return ''
    return new Date(reward.redeemExpiresAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }, [reward?.redeemExpiresAt])

  const statusBadge = useMemo(() => {
    switch (pageState) {
      case 'unclaimed':
        return { label: 'Unclaimed Pass', cls: 'bg-[#C89B62]/15 text-[#E8C99B] border-[#C89B62]/40' }
      case 'claimed':
      case 'available':
        return { label: 'Active • Valid In-Store', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' }
      case 'reserved':
        return { label: 'In Billing Checkout', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' }
      case 'redeemed':
        return { label: 'Redeemed', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' }
      case 'expired':
        return { label: 'Expired', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' }
      case 'revoked':
        return { label: 'Revoked', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' }
      case 'network_error':
        return { label: 'Connection Issue', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' }
      default:
        return { label: 'Invalid Pass', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' }
    }
  }, [pageState])

  return (
    <div className="min-h-screen w-full bg-[#0A0908] text-white flex flex-col items-center justify-between px-4 py-6 sm:py-10 font-sans">
      {/* Subtle Top Header */}
      <header className="w-full max-w-md flex flex-col items-center text-center mb-5">
        <div className="w-16 h-16 mb-2 flex items-center justify-center">
          <img src={alanLogoWhite} alt="ALAN" className="w-full h-full object-contain" />
        </div>
        <div className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#C89B62]">
          ALAN EXCLUSIVE REWARDS
        </div>
      </header>

      {/* Main Pass Card */}
      <main className="w-full max-w-md bg-[#161210] border border-[#2C241E] rounded-2xl shadow-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-5 animate-pulse">
            <div className="h-5 w-32 bg-[#26201B] rounded mx-auto" />
            <div className="h-10 w-48 bg-[#26201B] rounded mx-auto" />
            <div className="h-56 w-56 bg-[#26201B] rounded-xl mx-auto" />
            <div className="h-4 w-full bg-[#26201B] rounded" />
          </div>
        ) : pageState === 'invalid_link' || pageState === 'network_error' ? (
          <div className="p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#231D18] border border-[#3A2F26] flex items-center justify-center mx-auto text-[#C89B62]">
              {pageState === 'network_error' ? (
                <WifiOff className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-rose-400" />
              )}
            </div>
            <h1 className="text-lg font-bold text-white">
              {pageState === 'network_error' ? 'Network Connection Error' : 'Reward Link Not Valid'}
            </h1>
            <p className="text-xs text-[#A89F95] leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              onClick={loadReward}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C89B62] text-[#0A0908] text-xs font-bold hover:bg-[#D7AE79] transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Connection
            </button>
          </div>
        ) : reward ? (
          <div>
            {/* Campaign Banner / Top Strip */}
            {reward.bannerUrl ? (
              <div className="h-28 w-full overflow-hidden border-b border-[#2C241E]">
                <img
                  src={reward.bannerUrl}
                  alt={reward.campaignName}
                  className="w-full h-full object-cover opacity-90"
                />
              </div>
            ) : null}

            <div className="p-6 space-y-5">
              {/* Campaign Title & Live Status Pill */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#C89B62] font-semibold">
                    {reward.influencerName ? `Presented with ${reward.influencerName}` : 'ALAN Store Privilege'}
                  </p>
                  <h1 className="text-lg font-bold text-white mt-0.5 leading-snug">
                    {reward.campaignName}
                  </h1>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusBadge.cls}`}
                >
                  {statusBadge.label}
                </span>
              </div>

              {/* Hero Discount Box */}
              <div className="bg-[#1F1A16] border border-[#382D24] rounded-xl p-4 text-center">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#A89F95] mb-1">
                  Privileged Benefit
                </div>
                <div className="text-3xl font-extrabold tracking-tight text-[#E8C99B]">
                  {reward.discountLabel}
                </div>
                <div className="mt-1.5 text-[11px] text-[#B8AFA6] flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  {reward.minPurchasePaise > 0 && (
                    <span>Min. Purchase: ₹{(reward.minPurchasePaise / 100).toLocaleString('en-IN')}</span>
                  )}
                  {reward.maxDiscountPaise ? (
                    <span>Max Benefit: ₹{(reward.maxDiscountPaise / 100).toLocaleString('en-IN')}</span>
                  ) : null}
                  <span>Valid Till: {formattedValidity}</span>
                </div>
              </div>

              {/* Holder Identity (Masked Only) */}
              <div className="grid grid-cols-2 gap-3 bg-[#120F0D] border border-[#26201B] rounded-xl p-3.5 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C8278]">Winner</div>
                  <div className="font-semibold text-white mt-0.5 truncate">{reward.holderName}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C8278]">Registered Mobile</div>
                  <div className="font-mono text-white mt-0.5">{reward.holderPhoneMasked}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C8278]">Reference ID</div>
                  <div className="font-mono text-[#E8C99B] mt-0.5">{reward.rewardCode}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#8C8278]">Channel</div>
                  <div className="text-white mt-0.5">In-Store Billing Only</div>
                </div>
              </div>

              {/* Interactive Body by State */}
              {pageState === 'unclaimed' && (
                <div className="bg-[#1B1612] border border-[#C89B62]/40 rounded-xl p-5 text-center space-y-3">
                  <Sparkles className="w-7 h-7 text-[#E8C99B] mx-auto" />
                  <h2 className="text-sm font-bold text-white">Your ALAN Reward Pass is Ready</h2>
                  <p className="text-xs text-[#A89F95] leading-relaxed">
                    Tap below to activate your pass and reveal your live dynamic store QR code.
                  </p>
                  {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
                  <button
                    type="button"
                    disabled={claiming || !reward.canClaim}
                    onClick={handleClaim}
                    className="w-full py-3 rounded-xl bg-[#C89B62] hover:bg-[#D8AD76] disabled:opacity-50 text-[#0A0908] font-bold text-sm transition cursor-pointer"
                  >
                    {claiming
                      ? 'Activating Pass...'
                      : reward.campaignStatus !== 'active'
                      ? 'Campaign Currently Paused'
                      : 'Claim Reward & Show QR'}
                  </button>
                </div>
              )}

              {reward.canShowQr && (
                <div className="bg-white text-[#111111] rounded-xl p-5 text-center space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span className="flex items-center gap-1.5 text-slate-800">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      Live Store Redemption QR
                    </span>
                    <span className="font-mono text-slate-700 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {secondsLeft}s
                    </span>
                  </div>

                  {/* QR Code Canvas Image */}
                  <div className="flex items-center justify-center py-1">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="ALAN Dynamic Reward QR"
                        className="w-56 h-56 rounded-lg border border-slate-200"
                      />
                    ) : (
                      <div className="w-56 h-56 bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-500">
                        Generating secure QR...
                      </div>
                    )}
                  </div>

                  {/* 60-Second Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C89B62] transition-all duration-1000"
                      style={{ width: `${Math.min(100, Math.round((secondsLeft / 60) * 100))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>Refreshes automatically every 60s</span>
                    <button
                      type="button"
                      onClick={refreshDynamicQr}
                      disabled={qrRefreshing}
                      className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:text-black cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${qrRefreshing ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>

                  {pageState === 'reserved' && (
                    <div className="text-[11px] font-semibold bg-amber-50 border border-amber-200 text-amber-800 rounded-lg py-1.5 px-2.5">
                      Currently scanned at ALAN billing counter
                    </div>
                  )}
                </div>
              )}

              {pageState === 'redeemed' && (
                <div className="bg-[#1B1815] border border-emerald-500/30 rounded-xl p-5 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <h2 className="text-sm font-bold text-white">Reward Redeemed</h2>
                  <p className="text-xs text-[#A89F95]">
                    This single-use reward pass was redeemed on{' '}
                    {reward.redeemedAt
                      ? new Date(reward.redeemedAt).toLocaleString('en-IN')
                      : 'an earlier store visit'}
                    .
                  </p>
                </div>
              )}

              {pageState === 'expired' && (
                <div className="bg-[#1F1515] border border-rose-500/30 rounded-xl p-5 text-center space-y-2">
                  <Clock className="w-8 h-8 text-rose-400 mx-auto" />
                  <h2 className="text-sm font-bold text-white">Reward Validity Expired</h2>
                  <p className="text-xs text-[#A89F95]">
                    The redemption window ended on {formattedValidity}. Watch ALAN on Instagram for upcoming drops.
                  </p>
                </div>
              )}

              {pageState === 'revoked' && (
                <div className="bg-[#1F1515] border border-rose-500/30 rounded-xl p-5 text-center space-y-2">
                  <Ban className="w-8 h-8 text-rose-400 mx-auto" />
                  <h2 className="text-sm font-bold text-white">Reward Revoked</h2>
                  <p className="text-xs text-[#A89F95]">
                    This reward pass has been deactivated by ALAN administration and can no longer be redeemed.
                  </p>
                </div>
              )}

              {/* Instructions & Terms */}
              <div className="space-y-3 border-t border-[#26201B] pt-4 text-xs">
                <div>
                  <h3 className="font-semibold text-[#E8C99B] flex items-center gap-1.5 mb-1">
                    <Store className="w-3.5 h-3.5" />
                    How to Redeem In-Store
                  </h3>
                  <ol className="list-decimal list-inside space-y-1 text-[#B8AFA6] text-[11px] leading-relaxed">
                    <li>Select garments at the ALAN retail store.</li>
                    <li>Provide your registered mobile number at the billing counter.</li>
                    <li>Present this live, refreshing QR code screen to the cashier.</li>
                    <li>Cashier may ask to verify the original Instagram DM containing this private pass link.</li>
                  </ol>
                </div>

                <div>
                  <h3 className="font-semibold text-[#E8C99B] mb-1">Terms & Conditions</h3>
                  <p className="text-[11px] text-[#8C8278] leading-relaxed">{reward.termsAndConditions}</p>
                </div>

                <p className="text-[10px] text-[#6E665E] leading-relaxed border-t border-[#221C18] pt-2.5">
                  Security note: Dynamic QR codes refresh every 60 seconds to prevent expired screenshot reuse; however,
                  keeping your private pass link confidential remains important. Store staff may request visual proof
                  of your original ALAN message before completing checkout.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </main>

      <footer className="mt-6 text-center text-[11px] text-[#7D756D]">
        <span className="font-semibold text-[#C89B62]">ALAN</span> Men&apos;s Wear • Official Digital Reward Pass
      </footer>
    </div>
  )
}
