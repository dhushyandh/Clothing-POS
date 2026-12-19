import React, { useState, useRef, useEffect } from 'react'
import {
  Search,
  Bell,
  Store,
  Minus,
  Square,
  X,
  LogOut,
  User,
  Check,
  Menu,
  Barcode,
  ChevronDown,
  Plus,
} from 'lucide-react'
import { useAuthStore } from '../../stores/authStore'
import { usePosStore } from '../../stores/posStore'
import { PrinterStatusBadge, SyncStatusBadge } from '../ui/StatusIndicator'
import { toast } from 'sonner'

interface TopbarProps {
  onOpenSearch: () => void
  onOpenNotifications: () => void
  onTestPrint: () => void
  onNavigate?: (id: string) => void
  onToggleMobileMenu?: () => void
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenSearch,
  onOpenNotifications,
  onTestPrint,
  onNavigate,
  onToggleMobileMenu,
}) => {
  const { currentUser, switchRole, logout } = useAuthStore()
  const { dbStatus, syncWithCloudDatabase } = usePosStore()
  const [isSyncing, setIsSyncing] = useState(false)
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const isElectron = typeof window !== 'undefined' && 'electronAPI' in window

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleMinimize = () => {
    if (isElectron) {
      ;(window as any).electronAPI.minimizeWindow()
    }
  }

  const handleMaximize = () => {
    if (isElectron) {
      ;(window as any).electronAPI.maximizeWindow()
    }
  }

  const handleClose = () => {
    if (isElectron) {
      ;(window as any).electronAPI.closeWindow()
    }
  }

  return (
    <header className="h-16 bg-[#181412] border-b border-[#2C231D] flex items-center justify-between px-3 sm:px-5 select-none shrink-0 z-20 gap-3">
      {/* 1. LEFT: Brand Identity & Mobile Menu Toggle */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Mobile Hamburger Menu Toggle Button */}
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-2 rounded-xl text-stone-300 hover:text-white hover:bg-[#2A211C] transition cursor-pointer"
          title="Open Navigation Menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="w-9 h-9 rounded-xl bg-[#261E19] border border-[#C89B62]/40 flex items-center justify-center text-[#E8C99B] shadow-inner shrink-0">
          <Store className="h-4.5 w-4.5" />
        </div>

        <div className="min-w-0">
          <h1 className="text-xs sm:text-[15px] font-bold text-white tracking-tight flex items-center gap-1.5 truncate">
            <span className="truncate">Alan Clothing</span>
            <span className="text-[#D2A770] font-extrabold">– POS</span>
          </h1>
          <p className="hidden lg:block text-[11px] text-[#A3988E] font-medium truncate">
            Main Store • Vellore
          </p>
        </div>
      </div>

      {/* 2. CENTER: Clean Search, Scan (F2) & + New Bill (F1) */}
      <div className="hidden md:flex flex-1 min-w-0 max-w-2xl mx-2 lg:mx-4 items-center gap-2">
        <button
          onClick={onOpenSearch}
          className="flex-1 min-w-0 flex items-center justify-between px-3.5 py-2 bg-[#231D19] hover:bg-[#2C2520] border border-[#3B3028] focus:border-[#C89B62] rounded-xl text-sm text-[#A3988E] transition-all duration-200 group cursor-pointer shadow-inner"
        >
          <div className="flex items-center gap-2.5 min-w-0 truncate">
            <Search className="h-4 w-4 text-[#A3988E] group-hover:text-[#E8C99B] transition-colors shrink-0" />
            <span className="text-xs sm:text-[13px] truncate">
              Search products, barcodes, invoices, customers...
            </span>
          </div>
          <kbd className="hidden lg:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-mono font-medium text-[#8C8177] bg-[#181412] border border-[#3B3028] rounded-md shadow-xs shrink-0">
            Ctrl + K
          </kbd>
        </button>

        {/* Scan Barcode (F2) Pill Button */}
        <button
          type="button"
          onClick={() => {
            onNavigate?.('pos')
            setTimeout(() => {
              window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }))
            }, 60)
          }}
          className="hidden lg:flex px-3.5 py-2 rounded-xl bg-[#261F1B] border border-[#45382E] hover:bg-[#322923] text-[#E8C99B] font-bold text-xs items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
          title="Press F2 to focus barcode scanner"
        >
          <Barcode className="h-4 w-4 text-[#E8C99B]" />
          <span>Scan (F2)</span>
        </button>

        {/* Gold Primary CTA: + New Bill (F1) */}
        <button
          type="button"
          onClick={() => onNavigate?.('pos')}
          className="hidden sm:flex px-3.5 py-2 rounded-xl bg-gold-gradient hover:brightness-105 text-[#1A1410] font-black text-xs items-center gap-1.5 transition cursor-pointer shadow-md shadow-[#C89B62]/20 shrink-0 active:scale-95"
          title="Open POS Billing (F1)"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>New Bill (F1)</span>
        </button>
      </div>

      {/* 3. RIGHT CONTROLS: Luxury Minimalist Status & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 relative shrink-0">
        {/* Mobile Search Icon Button */}
        <button
          onClick={onOpenSearch}
          className="md:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#1B3240] transition cursor-pointer"
          title="Search Products"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Mobile Barcode Scanner Quick Icon */}
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }))
          }}
          className="md:hidden p-2 rounded-xl text-emerald-400 hover:text-white hover:bg-emerald-950/60 transition cursor-pointer"
          title="Scan Barcode"
        >
          <Barcode className="h-4 w-4" />
        </button>

        {/* Hardware Status: Printer (Compact) */}
        <PrinterStatusBadge onClick={onTestPrint} />

        {/* Sync Status Badge (Desktop Only) */}
        <SyncStatusBadge
          isSynced={dbStatus?.connected !== false}
          isSyncing={isSyncing}
          latencyMs={dbStatus?.latencyMs}
          onClick={async () => {
            if (isSyncing) return
            setIsSyncing(true)
            const toastId = toast.loading('Synchronizing with Neon PostgreSQL database...')
            const res = await syncWithCloudDatabase()
            setIsSyncing(false)
            if (res.success) {
              toast.success(res.message, { id: toastId })
            } else {
              toast.warning(res.message, { id: toastId })
            }
          }}
        />

        {/* Notifications Button */}
        <button
          onClick={onOpenNotifications}
          title="Notifications"
          className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#1B3240] transition cursor-pointer"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E5BB59] ring-2 ring-[#101D24]" />
        </button>

        {/* User Profile Menu with Animated Dropdown */}
        <div className="relative" ref={profileMenuRef}>
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2 p-1 sm:pl-2 sm:pr-3 sm:py-1.5 rounded-xl hover:bg-[#172B36] border border-transparent hover:border-[#243E4E] transition cursor-pointer group"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden bg-gradient-to-tr from-[#D4AF37] to-[#F5DE9B] text-[#071F1C] flex items-center justify-center font-black text-xs shadow-sm shrink-0 border border-[#C9A45A]/40">
              {currentUser?.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                currentUser?.name.charAt(0) || 'A'
              )}
            </div>

            <div className="hidden sm:block text-left min-w-0 max-w-[110px]">
              <div className="text-xs font-bold text-white truncate leading-tight">
                {currentUser?.name || 'Cashier 1'}
              </div>
              <div className="text-[10px] text-emerald-400 font-mono truncate">
                {currentUser?.role || 'Admin'}
              </div>
            </div>

            <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-slate-400 group-hover:text-white transition shrink-0" />
          </button>

          {/* Profile Popover Dropdown */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-[#11161D] border border-[#26303D] rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="p-3 border-b border-[#1E2530] flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-[#C9A45A] text-[#0D1117] flex items-center justify-center font-black text-sm shrink-0">
                  {currentUser?.avatar ? (
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    currentUser?.name.charAt(0) || 'A'
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{currentUser?.name}</div>
                  <div className="text-[11px] text-[#8B949E] truncate">{currentUser?.email}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#1C232E] text-[#E5BB59] font-bold text-[9px] border border-[#2D3848]">
                      {currentUser?.role}
                    </span>
                    {currentUser?.authProvider === 'google' && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold text-[9px]">
                        Google
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Fast Role Switcher */}
              <div className="px-3 py-2 border-b border-[#1E2530]">
                <div className="text-[10px] font-bold text-[#8B949E] uppercase tracking-wider mb-1.5">
                  Switch Active Role:
                </div>
                {(['Admin', 'Cashier 1', 'Cashier 2'] as const).map((role) => (
                  <button
                    key={role}
                    onClick={() => {
                      switchRole(role)
                      setIsProfileMenuOpen(false)
                      toast.info(`Switched terminal role to ${role}`)
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                      currentUser?.role === role
                        ? 'bg-[#1D2532] text-[#E5BB59]'
                        : 'text-slate-300 hover:bg-[#19202B] hover:text-white'
                    }`}
                  >
                    <span>{role}</span>
                    {currentUser?.role === role && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>

              <div className="p-1">
                <button
                  onClick={() => {
                    logout()
                    setIsProfileMenuOpen(false)
                    toast.info('Terminal locked. Signed out successfully.')
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/10 rounded-xl transition cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Lock & Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Windows Desktop Title Bar Controls (Electron) */}
        {isElectron && (
          <div className="hidden sm:flex items-center ml-1 border-l border-[#1D2F3A] pl-1.5 gap-0.5">
            <button
              onClick={handleMinimize}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1B3240] rounded-md transition cursor-pointer"
              title="Minimize"
            >
              <Minus size={13} />
            </button>
            <button
              onClick={handleMaximize}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1B3240] rounded-md transition cursor-pointer"
              title="Maximize"
            >
              <Square size={11} />
            </button>
            <button
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 rounded-md transition cursor-pointer"
              title="Close"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
