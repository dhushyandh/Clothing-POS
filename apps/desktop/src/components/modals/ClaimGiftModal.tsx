import React from 'react'
import {
  X,
  Gift,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react'
import { usePosStore, GiftScheme } from '../../stores/posStore'
import giftBoxImg from '../../assets/gift-box.png'
import { toast } from 'sonner'

interface ClaimGiftModalProps {
  isOpen: boolean
  onClose: () => void
  onOpenCustomerSelect?: () => void
}

export const ClaimGiftModal: React.FC<ClaimGiftModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    giftSchemes,
    activeCart,
    claimedGift,
    claimGift,
    removeClaimedGift,
  } = usePosStore()

  if (!isOpen) return null

  // Calculate current cart total excluding existing gift items
  const baseSubtotal = activeCart
    .filter((i) => !i.product.id.startsWith('gift-'))
    .reduce((sum, item) => sum + (item.unitPrice - item.discountAmount) * item.qty, 0)

  const handleClaimScheme = (scheme: GiftScheme) => {
    const giftValue = scheme.giftValue || 499
    claimGift({
      id: scheme.id,
      name: scheme.giftName,
      value: giftValue,
    })
    toast.success(
      `🎁 Gift Claimed: ${scheme.giftName}! Added to bill with Price Minus (-₹${giftValue.toLocaleString('en-IN')}) = ₹0 Net.`
    )
    onClose()
  }

  const handleRemoveGift = () => {
    removeClaimedGift()
    toast.info('Claimed gift removed from bill.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#CBD5E1] w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0D1117] to-[#161D26] text-white flex items-center justify-between border-b border-[#2D3848] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C9A45A]/20 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59] shrink-0">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black flex items-center gap-2">
                <span className="shimmer-text-gold tracking-tight">Select & Claim Free Gift</span>
                <span className="text-[10px] bg-[#E5BB59] text-[#101D24] px-2 py-0.5 rounded font-black tracking-wide border border-[#F5DE9B]">
                  PRICE MINUS (FREE)
                </span>
              </h3>
              <p className="text-[11px] text-[#A3C2BC] font-medium">
                Select eligible promotional gift to add to cart with 100% Price Minus (₹0.00 Net).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Spend Eligibility Banner */}
        <div className="bg-[#FAF8F5] border-b border-[#EAE2D5] px-4 py-3 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C9A45A]" />
            <span className="text-xs text-slate-700 font-semibold">
              Current Purchase Subtotal:{' '}
              <strong className="text-slate-900 font-mono text-sm">
                ₹{baseSubtotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </strong>
            </span>
          </div>
          <span className="text-[#12833C] text-[11px] font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" /> 100% Price Minus Guaranteed
          </span>
        </div>

        {/* Claimed Gift Status Pill (if already claimed) */}
        {claimedGift && (
          <div className="mx-4 mt-3 p-2.5 bg-gradient-to-r from-amber-50 to-[#FEF3C7] border border-[#F5DE9B] rounded-xl flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <img src={giftBoxImg} alt="Gift Box" className="w-6 h-6 object-contain" />
              <div>
                <span className="font-black text-[#854D0E]">Currently Claimed: </span>
                <span className="font-bold text-slate-800">{claimedGift.name}</span>
                <span className="ml-1.5 text-[10px] bg-emerald-700 text-white font-black px-1.5 py-0.5 rounded">
                  PRICE MINUS: -₹{claimedGift.value} (NET: ₹0)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRemoveGift}
              className="text-rose-600 hover:text-rose-800 font-bold text-xs flex items-center gap-1 px-2 py-0.5 rounded hover:bg-rose-50 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Remove Gift</span>
            </button>
          </div>
        )}

        {/* Body Content: List of Available Store Gifts */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {giftSchemes
            .filter((scheme) => scheme.active)
            .map((scheme) => {
              const giftValue = scheme.giftValue || 499
              const isEligible = baseSubtotal >= scheme.threshold
              const isCurrentlyClaimed = claimedGift?.id === scheme.id
              const diff = scheme.threshold - baseSubtotal

              return (
                <div
                  key={scheme.id}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isCurrentlyClaimed
                      ? 'bg-amber-50/60 border-amber-400 ring-2 ring-amber-300'
                      : isEligible
                      ? 'bg-white border-emerald-300 shadow-2xs hover:border-emerald-500'
                      : 'bg-slate-50/70 border-slate-200 opacity-80'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-16 h-12 rounded-lg bg-[#0D1117] text-[#E5BB59] flex flex-col items-center justify-center border border-[#C9A45A]/30 shrink-0">
                      <span className="text-[9px] text-slate-300 uppercase tracking-wider font-semibold">
                        Min Spend
                      </span>
                      <span className="text-xs font-black num-tabular">
                        ₹{scheme.threshold.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-extrabold text-[#17212B] flex items-center gap-2">
                        <span>{scheme.giftName}</span>
                        {isEligible && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                            Eligible
                          </span>
                        )}
                      </div>

                      {/* Price Minus Breakdown */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px]">
                        <span className="text-slate-400">
                          Original Value: <span className="line-through">₹{giftValue}</span>
                        </span>
                        <span className="font-bold text-emerald-700">
                          Price Minus: -₹{giftValue}
                        </span>
                        <span className="font-black text-emerald-800 bg-emerald-50 px-1 rounded">
                          Net: ₹0.00 FREE
                        </span>
                        <span className="text-slate-400 font-mono">
                          · Stock: {scheme.stock} left
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:self-center shrink-0">
                    {isCurrentlyClaimed ? (
                      <div className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-900 font-black text-xs flex items-center gap-1.5 shadow-2xs">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Claimed</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleClaimScheme(scheme)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-xs ${
                          isEligible
                            ? 'bg-gradient-to-r from-[#12833C] to-[#0E6830] hover:brightness-105 text-white'
                            : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                        }`}
                      >
                        <Gift className="h-3.5 w-3.5 text-[#E5BB59]" />
                        <span>
                          {isEligible ? 'Claim This Gift' : `Unlock (Spend ₹${diff.toLocaleString('en-IN')} more)`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#12833C]" />
            Claimed gift is automatically added to invoice at ₹0 Net with full price minus.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1 font-bold text-slate-700 hover:bg-slate-200 rounded-lg transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
