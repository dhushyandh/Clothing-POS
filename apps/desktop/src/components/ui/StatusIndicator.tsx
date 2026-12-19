import React from 'react'
import { Printer, Wifi, AlertTriangle, CheckCircle2 } from 'lucide-react'

export interface PrinterStatusProps {
  status?: 'online' | 'offline' | 'busy'
  model?: string
  onClick?: () => void
}

export const PrinterStatusBadge: React.FC<PrinterStatusProps> = ({
  status = 'online',
  model = '80mm USB Thermal',
  onClick,
}) => {
  const isOnline = status === 'online'

  return (
    <button
      type="button"
      onClick={onClick}
      title={isOnline ? 'USB Printer: Online & Ready (Click to Test)' : 'USB Printer: Disconnected'}
      className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#231D19] hover:bg-[#2F2621] border border-[#3B3028] text-xs font-medium text-[#C5B9AD] transition-all cursor-pointer group shrink-0"
    >
      <Printer className={`h-3.5 w-3.5 ${isOnline ? 'text-emerald-400' : 'text-slate-500'}`} />
      <span className="text-[11px] font-mono text-slate-300 group-hover:text-white hidden xl:inline">
        {model}
      </span>
      <span className="text-[11px] font-mono text-slate-300 group-hover:text-white xl:hidden">
        80mm
      </span>
      <span className="relative flex h-2 w-2">
        {isOnline && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            isOnline ? 'bg-emerald-500' : 'bg-slate-500'
          }`}
        />
      </span>
    </button>
  )
}

export const SyncStatusBadge: React.FC<{
  isSynced?: boolean
  isSyncing?: boolean
  latencyMs?: number
  onClick?: () => void
}> = ({ isSynced = true, isSyncing = false, latencyMs, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      title={
        isSyncing
          ? 'Syncing with Neon PostgreSQL cloud database...'
          : isSynced
          ? `Neon PostgreSQL DB Connected (${latencyMs || 35}ms). Click to Sync.`
          : 'Operating in Local Offline Mode. Click to reconnect.'
      }
      className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#231D19] hover:bg-[#2F2621] border border-[#3B3028] text-xs text-[#C5B9AD] hover:text-white transition cursor-pointer shrink-0"
    >
      <Wifi className={`h-3.5 w-3.5 ${isSyncing ? 'animate-pulse text-amber-300' : isSynced ? 'text-emerald-400' : 'text-amber-400'}`} />
      <span className="text-[11px] font-mono">
        {isSyncing ? 'Syncing...' : isSynced ? 'Sync Active' : 'Offline Mode'}
      </span>
      <span className="relative flex h-2 w-2">
        {isSynced && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        )}
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            isSynced ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
        />
      </span>
    </button>
  )
}
