import React from 'react'
import { Product } from '../../stores/posStore'

interface ProductGarmentVisualProps {
  product: Product
  className?: string
}

export const ProductGarmentVisual: React.FC<ProductGarmentVisualProps> = ({
  product,
  className = '',
}) => {
  // If product has an uploaded or custom image, render it directly
  if (product.imageUrl) {
    return (
      <div className={`w-full h-24 flex items-center justify-center overflow-hidden rounded-lg ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          className="w-full h-full object-contain drop-shadow-sm transition-transform duration-200 group-hover:scale-105"
          onError={(e) => {
            // Fallback gracefully to SVG if image URL fails to load
            ;(e.currentTarget as HTMLElement).style.display = 'none'
          }}
        />
      </div>
    )
  }

  const name = product.name.toLowerCase()
  const cat = (product.categoryName || '').toLowerCase()

  // 1. Round Neck / Basic T-Shirt
  if (name.includes('round neck') || (cat.includes('t-shirt') && !name.includes('polo'))) {
    const isNavy = name.includes('basic') || name.includes('cotton') || name.includes('blue')
    const fill = isNavy ? '#1E293B' : name.includes('white') ? '#F1F5F9' : '#0F172A'
    const stroke = isNavy ? '#334155' : name.includes('white') ? '#CBD5E1' : '#1E293B'

    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          {/* T-Shirt Body */}
          <path
            d="M32 20 L42 26 C46 29 54 29 58 26 L68 20 L86 34 L74 46 L68 40 L68 84 L32 84 L32 40 L26 46 L14 34 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Collar */}
          <path
            d="M42 26 C46 32 54 32 58 26"
            fill="none"
            stroke={stroke}
            strokeWidth="2"
          />
          {/* Fold / Shadow crease */}
          <path
            d="M32 40 L36 84 M68 40 L64 84"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />
        </svg>
      </div>
    )
  }

  // 2. Checks / Casual Shirt
  if (name.includes('check') || (cat.includes('shirt') && !name.includes('formal'))) {
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          <defs>
            <pattern id="checkPattern" width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill="#3B82F6" />
              <rect width="5" height="10" fill="#1E3A8A" />
              <rect width="10" height="5" fill="#1E40AF" />
              <line x1="0" y1="5" x2="10" y2="5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" />
              <line x1="5" y1="0" x2="5" y2="10" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" />
            </pattern>
          </defs>
          <path
            d="M34 22 L44 26 L50 32 L56 26 L66 22 L86 36 L75 48 L67 42 L67 85 L33 85 L33 42 L25 48 L14 36 Z"
            fill="url(#checkPattern)"
            stroke="#1E3A8A"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Collar */}
          <polygon points="34,22 46,31 43,24" fill="#1E3A8A" />
          <polygon points="66,22 54,31 57,24" fill="#1E3A8A" />
          {/* Placket */}
          <rect x="48" y="30" width="4" height="55" fill="#1E40AF" />
          <circle cx="50" cy="40" r="1" fill="#FFFFFF" />
          <circle cx="50" cy="52" r="1" fill="#FFFFFF" />
          <circle cx="50" cy="64" r="1" fill="#FFFFFF" />
        </svg>
      </div>
    )
  }

  // 3. Formal Shirt (Pure White / Crisp)
  if (name.includes('formal') && cat.includes('shirt')) {
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          <path
            d="M34 22 L44 26 L50 32 L56 26 L66 22 L86 36 L75 48 L67 42 L67 85 L33 85 L33 42 L25 48 L14 36 Z"
            fill="#F8FAFC"
            stroke="#94A3B8"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Collar Wings */}
          <polygon points="34,22 48,32 44,25" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.8" />
          <polygon points="66,22 52,32 56,25" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.8" />
          {/* Placket & Buttons */}
          <rect x="48.5" y="30" width="3" height="55" fill="#E2E8F0" />
          <circle cx="50" cy="42" r="0.9" fill="#071F1C" />
          <circle cx="50" cy="54" r="0.9" fill="#071F1C" />
          <circle cx="50" cy="66" r="0.9" fill="#071F1C" />
          {/* Pocket */}
          <rect x="37" y="44" width="7" height="9" rx="1" fill="none" stroke="#CBD5E1" strokeWidth="0.8" />
        </svg>
      </div>
    )
  }

  // 4. Polo T-Shirt (Green / Striped)
  if (name.includes('polo')) {
    const isGreen = name.includes('green') || !name.includes('striped')
    const baseColor = isGreen ? '#15803D' : '#1E293B'
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          <path
            d="M33 22 L43 27 L50 31 L57 27 L67 22 L85 36 L74 47 L67 41 L67 84 L33 84 L33 41 L26 47 L15 36 Z"
            fill={baseColor}
            stroke="rgba(0,0,0,0.2)"
            strokeWidth="1.2"
          />
          {/* Stripes if striped */}
          {name.includes('striped') && (
            <>
              <line x1="33" y1="52" x2="67" y2="52" stroke="#FFFFFF" strokeWidth="2.5" />
              <line x1="33" y1="62" x2="67" y2="62" stroke="#C9A45A" strokeWidth="2" />
            </>
          )}
          {/* Polo Collar */}
          <polygon points="34,22 47,30 44,24" fill="#14532D" />
          <polygon points="66,22 53,30 56,24" fill="#14532D" />
          <rect x="48.5" y="28" width="3" height="18" fill="#14532D" />
          <circle cx="50" cy="34" r="0.8" fill="#FFFFFF" />
          <circle cx="50" cy="40" r="0.8" fill="#FFFFFF" />
        </svg>
      </div>
    )
  }

  // 5. Jeans / Slim Fit / Regular Jeans
  if (cat.includes('jeans') || name.includes('jeans')) {
    const isDark = name.includes('regular') || name.includes('indigo')
    const denimColor = isDark ? '#1E3A8A' : '#2563EB'
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-18 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          {/* Jeans Shape */}
          <path
            d="M32 20 L68 20 L67 36 L65 86 L53 86 L50 48 L47 86 L35 86 L33 36 Z"
            fill={denimColor}
            stroke="#172554"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Waistband */}
          <rect x="32" y="20" width="36" height="5" fill="#1D4ED8" stroke="#172554" strokeWidth="1" />
          {/* Belt Loops */}
          <rect x="38" y="20" width="1.5" height="5" fill="#C9A45A" />
          <rect x="60" y="20" width="1.5" height="5" fill="#C9A45A" />
          {/* Pockets & Rivets */}
          <path d="M34 26 C38 31 43 29 45 25" fill="none" stroke="#C9A45A" strokeWidth="0.8" />
          <path d="M66 26 C62 31 57 29 55 25" fill="none" stroke="#C9A45A" strokeWidth="0.8" />
          <circle cx="49" cy="22.5" r="1.2" fill="#C9A45A" />
          {/* Whiskering / Crease */}
          <path d="M42 34 L48 38 M58 34 L52 38" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        </svg>
      </div>
    )
  }

  // 6. Cargo / Trousers
  if (cat.includes('trouser') || name.includes('trouser') || name.includes('cargo')) {
    const isCargo = name.includes('cargo')
    const color = isCargo ? '#78716C' : '#334155'
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-18 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          <path
            d="M32 20 L68 20 L67 36 L65 86 L53 86 L50 48 L47 86 L35 86 L33 36 Z"
            fill={color}
            stroke="#1C1917"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="32" y="20" width="36" height="5" fill="#57534E" stroke="#1C1917" strokeWidth="1" />
          {/* Cargo Flap Pockets */}
          {isCargo && (
            <>
              <rect x="31" y="48" width="7" height="10" rx="1" fill="#57534E" stroke="#292524" strokeWidth="0.8" />
              <rect x="62" y="48" width="7" height="10" rx="1" fill="#57534E" stroke="#292524" strokeWidth="0.8" />
            </>
          )}
        </svg>
      </div>
    )
  }

  // 7. Denim Jacket
  if (name.includes('jacket')) {
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          <path
            d="M32 22 L42 27 L50 32 L58 27 L68 22 L88 38 L76 50 L68 44 L68 85 L32 85 L32 44 L24 50 L12 38 Z"
            fill="#1D4ED8"
            stroke="#1E3A8A"
            strokeWidth="1.5"
          />
          {/* Jacket Collar */}
          <polygon points="34,22 47,31 43,24" fill="#1E40AF" />
          <polygon points="66,22 53,31 57,24" fill="#1E40AF" />
          {/* Chest Flap Pockets */}
          <rect x="36" y="42" width="9" height="8" rx="1" fill="#1E40AF" stroke="#C9A45A" strokeWidth="0.8" />
          <rect x="55" y="42" width="9" height="8" rx="1" fill="#1E40AF" stroke="#C9A45A" strokeWidth="0.8" />
          {/* Center Zip / Buttons */}
          <line x1="50" y1="32" x2="50" y2="85" stroke="#CBD5E1" strokeWidth="1.8" />
        </svg>
      </div>
    )
  }

  // 8. Hoodie
  if (name.includes('hoodie')) {
    return (
      <div className={`w-full h-24 flex items-center justify-center ${className}`}>
        <svg
          viewBox="0 0 100 100"
          className="w-20 h-20 object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105"
        >
          {/* Hood Arch */}
          <path d="M38 32 C38 16 62 16 62 32 Z" fill="#94A3B8" stroke="#64748B" strokeWidth="1.5" />
          {/* Body */}
          <path
            d="M31 30 L40 33 L50 36 L60 33 L69 30 L87 44 L77 56 L69 50 L69 85 L31 85 L31 50 L23 56 L13 44 Z"
            fill="#CBD5E1"
            stroke="#64748B"
            strokeWidth="1.5"
          />
          {/* Kangaroo Pocket */}
          <path
            d="M38 64 L62 64 L66 80 L34 80 Z"
            fill="#94A3B8"
            stroke="#64748B"
            strokeWidth="1"
          />
          {/* Hood Drawstrings */}
          <line x1="46" y1="34" x2="46" y2="46" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="54" y1="34" x2="54" y2="46" stroke="#475569" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    )
  }

  // Fallback: Elegant Men's Garment Outline
  return (
    <div className={`w-full h-24 flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="w-20 h-20 object-contain drop-shadow-sm transition-transform duration-200 group-hover:scale-105"
      >
        <path
          d="M33 22 L43 27 C47 30 53 30 57 27 L67 22 L85 36 L74 47 L67 41 L67 84 L33 84 L33 41 L26 47 L15 36 Z"
          fill="#F1F5F9"
          stroke="#94A3B8"
          strokeWidth="1.5"
        />
        <circle cx="50" cy="50" r="10" fill="#E2E8F0" />
      </svg>
    </div>
  )
}
