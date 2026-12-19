import React from 'react'
import { Gift, ArrowRight, Sparkles } from 'lucide-react'
import giftBoxImg from '../../assets/gift-box.png'

interface FreeGiftsCardProps {
  onManageGifts: () => void
}

export const FreeGiftsCard: React.FC<FreeGiftsCardProps> = ({ onManageGifts }) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0D1117] via-[#092B26] to-[#0D3830] border border-[#2D3848] p-5 flex flex-col justify-between shadow-lg text-white select-none transition-all duration-300 hover:shadow-xl hover:border-[#C9A45A]/50">
      {/* Background ambient lighting */}
      <div className="absolute -top-12 -right-12 w-40 h-40 bg-[radial-gradient(circle,rgba(201,164,90,0.25)_0%,transparent_70%)] pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-36 h-36 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />

      {/* Decorative Gold Stars/Particles */}
      <div className="absolute top-4 right-4 flex gap-1 pointer-events-none opacity-60">
        <span className="w-1 h-1 rounded-full bg-[#E5BB59]" />
        <span className="w-1.5 h-1.5 rounded-full bg-[#C9A45A]" />
        <span className="w-1 h-1 rounded-full bg-[#F5DE9B]" />
      </div>

      {/* Top Header & Tag */}
      <div className="relative z-10">
        <div className="flex items-center gap-1.5 text-[#E5BB59] text-[11px] font-bold uppercase tracking-wider mb-1">
          <Sparkles className="h-3.5 w-3.5 text-[#E5BB59] animate-pulse" />
          <span className="shimmer-text-gold font-extrabold">Active Promotion</span>
        </div>
        <h3 className="text-[21px] font-black tracking-tight leading-snug">
          <span className="shimmer-text-gold drop-shadow-sm">Free Gifts</span> <br />
          <span className="text-[#E5BB59]">on Customer Purchase</span>
        </h3>
      </div>

      {/* Center Highlight & 3D Gift Box */}
      <div className="relative z-10 my-3 flex items-center justify-between">
        <div>
          <div className="inline-block px-3 py-1 rounded-lg bg-gold-gradient text-[#071F1C] font-black text-xs tracking-wider uppercase shadow-sm shimmer-badge border border-[#F5DE9B]/60">
            Upto ₹18,000 Tier
          </div>
          <p className="text-[11px] text-[#A3C2BC] mt-2 max-w-[135px] leading-tight">
            Exclusive branded gifts across 7 customer spend tiers.
          </p>
        </div>

        <div className="relative group cursor-pointer">
          <div className="w-20 h-20 flex items-center justify-center relative animate-float">
            <img
              src={giftBoxImg}
              alt="Free Gifts"
              className="w-18 h-18 object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.6)] transform group-hover:scale-110 transition-transform duration-300"
            />
          </div>
        </div>
      </div>

      {/* Bottom Button */}
      <div className="relative z-10 pt-2 border-t border-[#194B42]">
        <button
          onClick={onManageGifts}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gold-gradient hover:brightness-105 active:scale-[0.98] text-[#071F1C] text-xs font-black transition-all duration-200 cursor-pointer shadow-md shadow-[#C9A45A]/20 group"
        >
          <Gift className="h-3.5 w-3.5 text-[#071F1C]" />
          <span>Manage Gift Schemes</span>
          <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  )
}
