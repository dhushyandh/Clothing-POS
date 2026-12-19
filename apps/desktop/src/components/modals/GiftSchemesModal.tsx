import React, { useState } from 'react'
import { X, Gift, Check, Sparkles, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { giftSchemesData } from '../../data/dashboardData'

interface GiftSchemesModalProps {
  isOpen: boolean
  onClose: () => void
}

export const GiftSchemesModal: React.FC<GiftSchemesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [schemes, setSchemes] = useState(giftSchemesData)

  if (!isOpen) return null

  const toggleScheme = (idx: number) => {
    const next = [...schemes]
    next[idx].active = !next[idx].active
    setSchemes(next)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-[#CBD5E1] w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0D1117] to-[#161D26] text-white flex items-center justify-between border-b border-[#2D3848]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C9A45A]/20 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold flex items-center gap-2">
                <span className="shimmer-text-gold">Free Gifts on Purchase</span>
                <span className="text-[10px] bg-[#E5BB59] text-[#101D24] px-2 py-0.5 rounded font-extrabold shimmer-badge border border-[#F5DE9B]">
                  UPTO ₹18,000
                </span>
              </h3>
              <p className="text-[11px] text-[#A3C2BC]">
                Configure tiered promotional gift allocations for retail billing
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tiers List */}
        <div className="p-5 overflow-y-auto space-y-2.5 max-h-[460px]">
          {schemes.map((scheme, index) => (
            <div
              key={scheme.threshold}
              className={`p-3.5 rounded-lg border transition-all flex items-center justify-between gap-4 ${
                scheme.active
                  ? 'bg-white border-[#E2E8F0] shadow-xs'
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-16 h-10 rounded-md bg-[#0D1117] text-[#E5BB59] font-extrabold text-xs flex flex-col items-center justify-center border border-[#C9A45A]/30">
                  <span className="text-[9px] text-slate-300 font-normal">Min Spend</span>
                  <span className="num-tabular">₹{scheme.threshold.toLocaleString('en-IN')}</span>
                </div>

                <div>
                  <div className="text-xs font-bold text-[#17212B]">
                    {scheme.giftName}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>Available Stock:</span>
                    <span className="font-semibold text-emerald-700 font-mono">
                      {scheme.stock} units
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => toggleScheme(index)}
                  className="flex items-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  {scheme.active ? (
                    <span className="text-emerald-600 flex items-center gap-1 font-semibold">
                      <ToggleRight className="h-6 w-6 text-[#12833C]" />
                      Active
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center gap-1">
                      <ToggleLeft className="h-6 w-6 text-slate-400" />
                      Paused
                    </span>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Automatically prompt cashier at POS checkout when bill exceeds threshold.
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-bold rounded-lg shadow-sm"
          >
            Save Scheme Rules
          </button>
        </div>
      </div>
    </div>
  )
}
