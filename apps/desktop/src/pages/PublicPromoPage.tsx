import React, { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Sparkles, Ticket } from 'lucide-react'
import alanLogoWhite from '../assets/alan-logo-white.png'
import { rewardsApi } from '../services/api/apiClient'
import { PublicRewardPage } from './PublicRewardPage'

interface PromoInfo {
  slug: string
  influencerName: string
  instagramHandle: string
  campaignName: string
  discountPercent: number
  discountLabel: string
  validityDays: number
  remainingPasses: number
  active: boolean
  exhausted: boolean
  expired: boolean
}

export const PublicPromoPage: React.FC<{ slug: string }> = ({ slug }) => {
  const [loading, setLoading] = useState(true)
  const [promo, setPromo] = useState<PromoInfo | null>(null)
  const [loadError, setLoadError] = useState('')
  const [holderName, setHolderName] = useState('')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [claimedToken, setClaimedToken] = useState<string | null>(null)

  const loadPromo = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await rewardsApi.getPublicPromo(slug)
      if (res?.success && res.promo) {
        setPromo(res.promo)
      } else {
        setLoadError(res?.error || 'This ALAN influencer offer link is invalid.')
      }
    } catch {
      setLoadError('Unable to reach ALAN server. Please check your internet connection.')
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    loadPromo()
  }, [loadPromo])

  if (claimedToken) {
    return <PublicRewardPage claimToken={claimedToken} />
  }

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setClaimError('')
    try {
      const res = await rewardsApi.claimPublicPromo({
        slug,
        holderName: holderName.trim(),
        phone: phone.trim(),
      })
      if (res?.success && res.claimToken) {
        // Update browser URL cleanly so refresh preserves their live reward pass
        if (typeof window !== 'undefined' && res.rewardPath) {
          window.history.replaceState({}, document.title, res.rewardPath)
        }
        setClaimedToken(res.claimToken)
      } else {
        setClaimError(res?.error || 'Unable to generate your pass right now.')
      }
    } catch {
      setClaimError('Network error. Please retry.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#0A0908] text-white flex flex-col items-center justify-between px-4 py-8 font-sans">
      <header className="w-full max-w-md flex flex-col items-center text-center mb-5">
        <div className="w-16 h-16 mb-2">
          <img src={alanLogoWhite} alt="ALAN" className="w-full h-full object-contain" />
        </div>
        <div className="text-[11px] font-bold tracking-[0.28em] uppercase text-[#C89B62]">
          ALAN EXCLUSIVE OFFER
        </div>
      </header>

      <main className="w-full max-w-md bg-[#161210] border border-[#2C241E] rounded-2xl shadow-2xl p-6 space-y-5">
        {loading ? (
          <div className="py-10 text-center text-xs text-[#A89F95]">Loading ALAN offer...</div>
        ) : loadError || !promo ? (
          <div className="py-6 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
            <h1 className="text-base font-bold">Offer Unavailable</h1>
            <p className="text-xs text-[#A89F95]">{loadError}</p>
          </div>
        ) : !promo.active ? (
          <div className="py-6 text-center space-y-3">
            <Ticket className="w-8 h-8 text-[#C89B62] mx-auto" />
            <h1 className="text-base font-bold">
              {promo.exhausted ? 'All Passes Claimed' : 'Offer Currently Inactive'}
            </h1>
            <p className="text-xs text-[#A89F95]">
              {promo.exhausted
                ? `All limited-edition passes from ${promo.influencerName} have been claimed.`
                : 'This ALAN campaign is paused or expired.'}
            </p>
          </div>
        ) : (
          <>
            <div className="text-center space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[#C89B62] font-semibold">
                {promo.influencerName} {promo.instagramHandle ? `(${promo.instagramHandle})` : ''} × ALAN
              </p>
              <h1 className="text-xl font-extrabold text-white">{promo.discountLabel} In-Store</h1>
              <p className="text-xs text-[#A89F95]">
                Valid for {promo.validityDays} days • Single-use • {promo.remainingPasses} passes left
              </p>
            </div>

            <form onSubmit={handleClaim} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#E8C99B] mb-1">
                  Your Name
                </label>
                <input
                  required
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 bg-[#0F0D0C] border border-[#382D24] focus:border-[#C89B62] rounded-xl text-white text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#E8C99B] mb-1">
                  Mobile Number
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  maxLength={14}
                  className="w-full px-3.5 py-2.5 bg-[#0F0D0C] border border-[#382D24] focus:border-[#C89B62] rounded-xl text-white font-mono text-sm outline-none"
                />
              </div>

              {claimError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
                  {claimError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#C89B62] hover:bg-[#D8AD76] text-[#0A0908] font-bold text-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{submitting ? 'Generating Your QR Pass...' : 'Get My Store Reward QR'}</span>
              </button>
            </form>

            <div className="flex items-center gap-2 text-[11px] text-[#8C8278] pt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#C89B62] shrink-0" />
              <span>1 pass per mobile number. Show the live QR at the ALAN billing counter.</span>
            </div>
          </>
        )}
      </main>

      <footer className="mt-6 text-[11px] text-[#7D756D]">
        <span className="font-semibold text-[#C89B62]">ALAN</span> Men&apos;s Wear
      </footer>
    </div>
  )
}
