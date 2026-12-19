import React, { useEffect, useState } from 'react'
import logoImg from '../../assets/alan-logo-white.png'

interface SplashScreenProps {
  onFinish: () => void
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [stageIndex, setStageIndex] = useState(0)
  const [isFadingOut, setIsFadingOut] = useState(false)

  const stages = [
    'Connecting to store database...',
    'Loading inventory & barcode catalog...',
    'Preparing high-speed billing engine...',
  ]

  useEffect(() => {
    // Stage 1 -> Stage 2
    const timer1 = setTimeout(() => setStageIndex(1), 320)
    // Stage 2 -> Stage 3
    const timer2 = setTimeout(() => setStageIndex(2), 650)
    // Start fadeout
    const timer3 = setTimeout(() => setIsFadingOut(true), 950)
    // Complete and unmount splash
    const timer4 = setTimeout(() => onFinish(), 1200)

    return () => {
      clearTimeout(timer1)
      clearTimeout(timer2)
      clearTimeout(timer3)
      clearTimeout(timer4)
    }
  }, [onFinish])

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#161210] select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Radial Champagne Ambient Glow behind Logo */}
      <div className="absolute w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(200,155,98,0.22)_0%,rgba(255,255,255,0.04)_45%,transparent_70%)] pointer-events-none animate-pulse duration-1000" />

      {/* Decorative Gold Border Line Overlay */}
      <div className="absolute inset-8 border border-[#C89B62]/20 rounded-3xl pointer-events-none flex flex-col justify-between p-6">
        <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-[#C89B62]/70">
          <span>ALAN CLOTHING</span>
          <span>EST. 2026</span>
        </div>
        <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-[#C89B62]/70">
          <span>RETAIL POS SYSTEM</span>
          <span>FLAGSHIP EDITION</span>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-500">
        {/* Alan Stag Crest Logo with Subtle Shimmer */}
        <div className="relative w-32 h-32 mb-4 group flex items-center justify-center">
          <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-[#F3D9B1]/15 to-[#C89B62]/15 blur-md pointer-events-none" />
          <img
            src={logoImg}
            alt="Alan Clothing"
            className="w-full h-full object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.8)] relative z-10"
          />
          <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
            <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-12 animate-light-sweep" />
          </div>
        </div>

        {/* Brand Typography */}
        <h1 className="text-2xl font-serif font-bold text-white tracking-wider">
          Alan Clothing
        </h1>
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E8C99B] mt-1">
          Retail POS System
        </p>

        {/* Minimalist Gold Progress Bar */}
        <div className="w-56 h-1 bg-[#261E19] rounded-full overflow-hidden mt-8 border border-[#3B2E25]">
          <div
            className="h-full bg-gradient-to-r from-[#D2A770] via-[#F3D9B1] to-[#B48349] transition-all duration-300 rounded-full"
            style={{ width: `${((stageIndex + 1) / stages.length) * 100}%` }}
          />
        </div>

        {/* Status text */}
        <p className="text-xs font-mono text-[#A3988E] mt-3 tracking-wide transition-all duration-150">
          {stages[stageIndex]}
        </p>
      </div>
    </div>
  )
}
