import React from 'react'
import {
  ShoppingCart,
  Receipt,
  Coins,
  Box,
  PackageCheck,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
} from 'lucide-react'
import { KpiItem } from '../../types/dashboard'
import { AnimatedCounter } from '../ui/AnimatedCounter'

interface KpiCardProps {
  item: KpiItem
  numericValue?: number
  prefix?: string
  onClick?: () => void
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  ShoppingCart,
  Receipt,
  Coins,
  Box,
  PackageCheck,
  AlertTriangle,
}

export const KpiCard: React.FC<KpiCardProps> = ({
  item,
  numericValue,
  prefix = '',
  onClick,
}) => {
  const Icon = iconMap[item.iconName] || Box

  // Parse numeric value if not explicitly passed
  let numVal = numericValue
  let cleanPrefix = prefix
  if (numVal === undefined) {
    if (typeof item.value === 'string' && item.value.startsWith('₹')) {
      cleanPrefix = '₹'
      numVal = parseInt(item.value.replace(/[^0-9]/g, ''), 10) || 0
    } else {
      numVal = parseInt(String(item.value).replace(/[^0-9]/g, ''), 10) || 0
    }
  }

  // Card specific accents
  const isSalesCard = item.id.includes('sales')
  const isProductCard = item.id.includes('products')

  if (isSalesCard) {
    return (
      <div
        onClick={onClick}
        className="rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between transition-all duration-200 cursor-pointer group relative overflow-hidden min-w-0 bg-gradient-to-br from-[#161210] via-[#201A16] to-[#2B211B] border border-[#3B2E24] text-white shadow-lg hover:-translate-y-0.5 hover:shadow-xl"
      >
        {/* Subtle Decorative Gold Wave Curve SVG matching mockup */}
        <svg
          className="absolute right-0 bottom-0 w-28 h-20 opacity-45 pointer-events-none"
          viewBox="0 0 120 80"
          fill="none"
        >
          <path
            d="M10 72 C 35 68, 45 42, 68 50 C 90 58, 95 22, 120 26 L 120 80 L 10 80 Z"
            fill="url(#kpiGoldGrad)"
            fillOpacity="0.25"
          />
          <path
            d="M10 72 C 35 68, 45 42, 68 50 C 90 58, 95 22, 120 26"
            stroke="#D2A770"
            strokeWidth="1.8"
            fill="none"
          />
          <defs>
            <linearGradient id="kpiGoldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D2A770" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#161210" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#2B221C] border border-[#C89B62]/40 text-[#E8C99B] flex items-center justify-center shrink-0">
            <Icon className="h-4.5 w-4.5" />
          </div>
          <span className="text-xs font-semibold text-[#D6CBC0] tracking-tight truncate">
            {item.title}
          </span>
        </div>

        <div className="relative z-10 mt-3 min-w-0">
          <div className="text-2xl 2xl:text-[26px] font-black tracking-tight text-white num-tabular leading-tight truncate">
            <AnimatedCounter value={numVal} prefix={cleanPrefix} duration={650} />
          </div>
          {item.changePercent !== undefined && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span className="num-tabular">+{item.changePercent}%</span>
              <span className="text-[#B5AAA0] font-medium">vs yesterday</span>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      onClick={onClick}
      className={`pos-card pos-card-hover p-3.5 sm:p-4 flex flex-col justify-between transition-all duration-200 cursor-pointer group relative overflow-hidden min-w-0 ${
        item.isAlert
          ? 'bg-gradient-to-br from-[#FFF6F6] to-[#FDEBEB] border-[#F4CACA] hover:border-rose-300'
          : isProductCard
          ? 'bg-white hover:border-[#D7C6B1]'
          : 'bg-white hover:border-[#D7C6B1]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
            item.isAlert
              ? 'bg-rose-100/90 text-[#C73535]'
              : 'bg-[#F6F1EA] text-[#4A3B31] border border-[#EAE2D6]'
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>

        <div className="flex-1 min-w-0 pt-0.5">
          <div className="text-[11.5px] font-semibold text-[#6E655D] tracking-tight truncate">
            {item.title}
          </div>
          <div
            className={`text-xl lg:text-2xl font-black tracking-tight num-tabular mt-0.5 truncate leading-tight ${
              item.isAlert ? 'text-[#B91C1C]' : 'text-[#1A1411]'
            }`}
          >
            <AnimatedCounter value={numVal} prefix={cleanPrefix} duration={650} />
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-1">
        {item.changePercent !== undefined ? (
          <div
            className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
              item.trend === 'up'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                : 'bg-rose-50 text-rose-700 border border-rose-200/80'
            }`}
          >
            {item.trend === 'up' ? (
              <TrendingUp className="h-3 w-3 shrink-0" />
            ) : (
              <TrendingDown className="h-3 w-3 shrink-0" />
            )}
            <span className="num-tabular">
              {item.changePercent > 0 ? `+${item.changePercent}%` : `${item.changePercent}%`}
            </span>
          </div>
        ) : (
          <span className="text-[10.5px] text-[#8E8479] font-medium truncate">
            {item.changeLabel || ''}
          </span>
        )}
      </div>
    </div>
  )
}
