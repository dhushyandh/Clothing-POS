import React from 'react'

interface ShimmerProps {
  className?: string
}

export const ShimmerSkeleton: React.FC<ShimmerProps> = ({ className = 'h-4 w-full' }) => {
  return <div className={`shimmer-surface rounded-md ${className}`} />
}

export const StatCardSkeleton: React.FC = () => {
  return (
    <div className="pos-card p-3 sm:p-3.5 2xl:p-4 space-y-2.5 min-w-0">
      <div className="flex items-center justify-between">
        <ShimmerSkeleton className="h-8 w-8 rounded-xl" />
        <ShimmerSkeleton className="h-5 w-14 rounded-full" />
      </div>
      <div className="space-y-1.5 pt-1">
        <ShimmerSkeleton className="h-3 w-20" />
        <ShimmerSkeleton className="h-6 w-28" />
        <ShimmerSkeleton className="h-2.5 w-16" />
      </div>
    </div>
  )
}

export const ChartSkeleton: React.FC = () => {
  return (
    <div className="pos-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <ShimmerSkeleton className="h-4 w-32" />
          <ShimmerSkeleton className="h-3 w-48" />
        </div>
        <ShimmerSkeleton className="h-7 w-40 rounded-lg" />
      </div>
      <div className="h-64 flex items-end gap-3 pt-6 px-4">
        {[40, 65, 55, 80, 95, 70, 85].map((h, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2">
            <div
              className="w-full shimmer-surface rounded-t-md"
              style={{ height: `${h}%` }}
            />
            <ShimmerSkeleton className="h-2.5 w-6" />
          </div>
        ))}
      </div>
    </div>
  )
}

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="pos-card overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <ShimmerSkeleton className="h-4 w-36" />
        <ShimmerSkeleton className="h-4 w-20" />
      </div>
      <div className="divide-y divide-slate-100 p-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="p-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShimmerSkeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-1.5">
                <ShimmerSkeleton className="h-3.5 w-32" />
                <ShimmerSkeleton className="h-2.5 w-20" />
              </div>
            </div>
            <ShimmerSkeleton className="h-3.5 w-16" />
            <ShimmerSkeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}
