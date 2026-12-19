import React, { useEffect, useState, useRef } from 'react'

interface AnimatedCounterProps {
  value: number
  prefix?: string
  suffix?: string
  duration?: number // ms, default 700
  formatter?: (val: number) => string
  className?: string
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  prefix = '',
  suffix = '',
  duration = 700,
  formatter,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value)
  const prevValueRef = useRef<number>(value)

  useEffect(() => {
    // Check for reduced motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion || duration <= 0) {
      setDisplayValue(value)
      prevValueRef.current = value
      return
    }

    const startVal = prevValueRef.current
    const diff = value - startVal

    if (diff === 0) {
      setDisplayValue(value)
      return
    }

    let startTime: number | null = null
    let animationFrameId: number

    // Ease-out cubic: 1 - pow(1 - t, 3)
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

    const step = (currentTime: number) => {
      if (!startTime) startTime = currentTime
      const progress = Math.min((currentTime - startTime) / duration, 1)
      const currentEased = easeOutCubic(progress)
      const nextVal = Math.round(startVal + diff * currentEased)

      setDisplayValue(nextVal)

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step)
      } else {
        setDisplayValue(value)
        prevValueRef.current = value
      }
    }

    animationFrameId = requestAnimationFrame(step)

    return () => cancelAnimationFrame(animationFrameId)
  }, [value, duration])

  const formatted = formatter
    ? formatter(displayValue)
    : displayValue.toLocaleString('en-IN')

  return (
    <span className={`num-tabular inline-block transition-transform duration-75 ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
