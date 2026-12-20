import React, { useState } from 'react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import {
  LayoutDashboard,
  ShoppingCart,
  Shirt,
  Boxes,
  Ticket,
  Menu,
} from 'lucide-react'
import { usePosStore } from '../../stores/posStore'

interface AppShellProps {
  children: React.ReactNode
  activeNav: string
  onSelectNav: (id: string) => void
  onOpenSearch: () => void
  onOpenNotifications: () => void
  onTestPrint: () => void
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeNav,
  onSelectNav,
  onOpenSearch,
  onOpenNotifications,
  onTestPrint,
}) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const { activeCart } = usePosStore()

  const totalCartUnits = activeCart.reduce((sum, item) => sum + item.qty, 0)

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F6F2EC]">
      {/* 1. Sidebar (Desktop Permanent + Mobile Slide-over Drawer) */}
      <Sidebar
        activeNav={activeNav}
        onSelectNav={(id) => {
          onSelectNav(id)
          setIsMobileSidebarOpen(false)
        }}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Topbar with Responsive Controls */}
        <Topbar
          onOpenSearch={onOpenSearch}
          onOpenNotifications={onOpenNotifications}
          onTestPrint={onTestPrint}
          onNavigate={onSelectNav}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        />

        {/* Scrollable Main Content: Fluid full-page scroll on mobile (< lg:), fixed 2-panel on desktop (>= lg:) */}
        <main
          className={`flex-1 ${
            activeNav === 'pos'
              ? 'overflow-y-auto lg:overflow-hidden flex flex-col min-h-0'
              : 'overflow-y-auto pb-24 md:pb-0'
          } bg-[#F6F2EC] relative`}
        >
          {children}
        </main>

        {/* 3. Floating Rounded Corner Bottom Navigation Bar (< md:) */}
        <div className="md:hidden fixed bottom-3 inset-x-3 z-40 flex justify-center pointer-events-none">
          <nav className="w-full max-w-md h-16 bg-[#161210]/95 backdrop-blur-xl border border-[#3A2E25] rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.55)] flex items-center justify-around px-1.5 py-1 select-none pointer-events-auto">
            {/* Dashboard */}
            <button
              onClick={() => onSelectNav('dashboard')}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 ${
                activeNav === 'dashboard'
                  ? 'bg-[#28201B] text-[#E8C99B] shadow-xs'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">Dashboard</span>
            </button>

            {/* POS Billing */}
            <button
              onClick={() => onSelectNav('pos')}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl transition-all cursor-pointer relative active:scale-95 ${
                activeNav === 'pos'
                  ? 'bg-[#28201B] text-[#E8C99B] shadow-xs'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4 shrink-0" />
                {totalCartUnits > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-[#C89B62] text-[#161210] text-[9px] font-black rounded-full w-4 h-4 flex items-center justify-center ring-2 ring-[#161210]">
                    {totalCartUnits}
                  </span>
                )}
              </div>
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">POS Bill</span>
            </button>

            {/* Products */}
            <button
              onClick={() => onSelectNav('products')}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 ${
                activeNav === 'products'
                  ? 'bg-[#28201B] text-[#E8C99B] shadow-xs'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              <Shirt className="h-4 w-4 shrink-0" />
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">Products</span>
            </button>

            {/* Inventory */}
            <button
              onClick={() => onSelectNav('inventory')}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 ${
                activeNav === 'inventory'
                  ? 'bg-[#28201B] text-[#E8C99B] shadow-xs'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              <Boxes className="h-4 w-4 shrink-0" />
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">Inventory</span>
            </button>

            {/* Influencers & Coupons */}
            <button
              onClick={() => onSelectNav('influencers')}
              className={`flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl transition-all cursor-pointer active:scale-95 ${
                activeNav === 'influencers'
                  ? 'bg-[#28201B] text-[#E8C99B] shadow-xs'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              <Ticket className="h-4 w-4 shrink-0" />
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">Influencers</span>
            </button>

            {/* More Menu Drawer */}
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-0.5 rounded-xl text-[#8B949E] hover:text-white transition-all cursor-pointer active:scale-95"
            >
              <Menu className="h-4 w-4 shrink-0" />
              <span className="text-[9.5px] font-bold mt-1 truncate max-w-full">More</span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  )
}
