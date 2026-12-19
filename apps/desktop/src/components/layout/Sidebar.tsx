import React from 'react'
import {
  LayoutDashboard,
  ShoppingCart,
  Shirt,
  Layers,
  Boxes,
  Truck,
  Building2,
  Users,
  RotateCcw,
  Gift,
  CalendarCheck,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowRight,
  FileText,
  QrCode,
} from 'lucide-react'
import logoImg from '../../assets/alan-logo-white.png'
import winterDropImg from '../../assets/alan-winter-drop.jpg'

export interface NavItem {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
}

interface SidebarProps {
  activeNav: string
  onSelectNav: (id: string) => void
  isCollapsed: boolean
  onToggleCollapse: () => void
  isMobileOpen?: boolean
  onCloseMobile?: () => void
}

export const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'POS Billing', icon: ShoppingCart, badge: 'F1' },
  { id: 'products', label: 'Products', icon: Shirt },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'purchase', label: 'Purchase / GRN', icon: Truck },
  { id: 'vendors', label: 'Vendors', icon: Building2 },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'gifts', label: 'Discounts & Offers', icon: Gift },
  { id: 'qr-rewards', label: 'QR Rewards', icon: QrCode },
  { id: 'returns', label: 'Returns & Exchange', icon: RotateCcw },
  { id: 'staff', label: 'Staff & Attendance', icon: CalendarCheck },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const handleItemClick = (id: string) => {
    onSelectNav(id)
    if (onCloseMobile) onCloseMobile()
  }

  // Sidebar navigation links content (reusable for desktop & mobile drawer)
  const navContent = (
    <div className="flex flex-col h-full select-none">
      {/* Top Branding Section */}
      <div className="relative flex flex-col items-center pt-4 pb-3 px-3 border-b border-[#2C231D]">
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center justify-center flex-1">
            <div className="relative group cursor-pointer transition-transform duration-200 hover:scale-105">
              <img
                src={logoImg}
                alt="Alan Clothing"
                className={`object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)] ${
                  isCollapsed ? 'h-10 w-10' : 'h-14 sm:h-16 w-auto'
                }`}
              />
            </div>
          </div>

          {/* Close button for mobile drawer */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-[#2A211C] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {(!isCollapsed || isMobileOpen) && (
          <div className="text-center mt-1.5 w-full animate-in fade-in duration-200">
            <div className="text-[14px] font-serif font-bold text-white tracking-wide">
              Alan Clothing
            </div>
            <div className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-[#2A211B] border border-[#3E3229] text-[10px] font-semibold tracking-wider text-[#E8C99B]">
              Retail POS System
            </div>
          </div>
        )}

        {/* Desktop Collapse toggle button */}
        <button
          onClick={onToggleCollapse}
          className="hidden md:flex absolute -right-3 top-6 bg-[#231C17] hover:bg-[#322821] text-[#D2A770] hover:text-white border border-[#3E3229] rounded-full p-1 shadow-md transition-all z-40 cursor-pointer"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5 scrollbar-none">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activeNav === item.id

          return (
            <button
              key={item.id}
              onClick={() => handleItemClick(item.id)}
              title={isCollapsed && !isMobileOpen ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[12.5px] font-semibold transition-all duration-200 group relative cursor-pointer active:scale-[0.98] ${
                isActive
                  ? 'bg-gold-gradient text-[#1A1410] shadow-md shadow-[#C89B62]/25'
                  : 'text-[#B5AAA0] hover:text-white hover:bg-[#241D18]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  isActive
                    ? 'text-[#1A1410]'
                    : 'text-[#9A8E82] group-hover:text-[#E8C99B] group-hover:translate-x-0.5'
                }`}
              />

              {(!isCollapsed || isMobileOpen) && (
                <span className="truncate flex-1 text-left transition-colors">
                  {item.label}
                </span>
              )}

              {(!isCollapsed || isMobileOpen) && item.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold transition-all ${
                    isActive
                      ? 'bg-[#1A1410]/15 text-[#1A1410]'
                      : 'bg-[#2A211B] text-[#E8C99B] group-hover:bg-[#382C24]'
                  }`}
                >
                  {item.badge}
                </span>
              )}

              {/* Tooltip on collapsed desktop state */}
              {isCollapsed && !isMobileOpen && (
                <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-[#161210] text-white text-xs font-bold rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap border border-[#3E3229]">
                  {item.label}
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* Bottom Boutique Winter Drop Visual Card */}
      {(!isCollapsed || isMobileOpen) && (
        <div className="px-3 pb-3 mt-auto">
          <div
            onClick={() => handleItemClick('products')}
            className="relative rounded-2xl overflow-hidden border border-[#3A2E25] bg-[#120E0C] shadow-lg group cursor-pointer h-28"
          >
            <img
              src={winterDropImg}
              alt="New Collection Winter Drop"
              className="w-full h-full object-cover object-center opacity-85 group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#120E0C] via-[#120E0C]/45 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-2.5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-black text-white leading-tight">New Collection</div>
                <div className="text-[10px] text-[#E8C99B] font-medium truncate">
                  Winter Drop · Now In-Store
                </div>
              </div>
              <div className="w-7 h-7 rounded-full bg-gold-gradient text-[#1A1410] flex items-center justify-center shrink-0 shadow-md group-hover:translate-x-0.5 transition-transform">
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <>
      {/* 1. DESKTOP PERMANENT SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col h-screen shrink-0 bg-sidebar-gradient border-r border-[#2C231D] transition-all duration-300 ease-out select-none z-30 ${
          isCollapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        {navContent}
      </aside>

      {/* 2. MOBILE DRAWER SLIDE-OVER */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop overlay */}
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
          />
          {/* Slide-in drawer container */}
          <div className="relative w-[280px] max-w-[85vw] h-full bg-sidebar-gradient z-10 border-r border-[#133832] shadow-2xl flex flex-col animate-in slide-in-from-left duration-250">
            {navContent}
          </div>
        </div>
      )}
    </>
  )
}
