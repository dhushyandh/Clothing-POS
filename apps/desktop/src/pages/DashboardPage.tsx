import React, { useState } from 'react'
import {
  Calendar,
  RotateCcw,
  ChevronDown,
  ArrowRight,
  Zap,
  ShoppingCart,
  Barcode,
  PlusSquare,
  Layers,
  Truck,
  BarChart3,
  Boxes,
  Users,
  Tag,
  UserCheck,
  Settings,
} from 'lucide-react'
import { KpiCard } from '../components/dashboard/KpiCard'
import { SalesChart } from '../components/dashboard/SalesChart'
import { CategoryDonutChart } from '../components/dashboard/CategoryDonutChart'
import { RecentTransactionsTable } from '../components/dashboard/RecentTransactionsTable'
import { BestSellingProducts } from '../components/dashboard/BestSellingProducts'
import { StockAlertsCard } from '../components/dashboard/StockAlertsCard'
import { KpiItem } from '../types/dashboard'
import { usePosStore } from '../stores/posStore'
import { useAuthStore } from '../stores/authStore'
import { TypewriterGreeting } from '../components/common/TypewriterGreeting'
import { StatCardSkeleton, ChartSkeleton, TableSkeleton } from '../components/ui/ShimmerSkeleton'
import bannerRackImg from '../assets/alan-banner-rack.jpg'
import collectionHeroImg from '../assets/alan-collection-hero.jpg'

interface DashboardPageProps {
  onSelectTransaction: (tx: any) => void
  onViewAllTransactions: () => void
  onOpenVendorDues: () => void
  onOpenLowStock: () => void
  onOpenGiftSchemes: () => void
  onNavigate?: (pageId: string) => void
  onOpenSearch?: () => void
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onSelectTransaction,
  onViewAllTransactions,
  onOpenLowStock,
  onOpenGiftSchemes,
  onNavigate,
  onOpenSearch,
}) => {
  const { sales, products } = usePosStore()
  const { currentUser } = useAuthStore()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedDate] = useState(() => {
    try {
      return `Today, ${new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`
    } catch {
      return 'Today, 17 Nov 2026'
    }
  })

  const handleRefresh = () => {
    setIsRefreshing(true)
    setTimeout(() => {
      setIsRefreshing(false)
    }, 450)
  }

  // Real-time calculations from store
  const todaySalesTotal = sales.reduce((sum, s) => sum + s.grandTotal, 0)
  const todayBillsCount = sales.length
  const avgBillValue = todayBillsCount > 0 ? Math.round(todaySalesTotal / todayBillsCount) : 0
  const totalProductsCount = products.length
  const totalStockCount = products.reduce((sum, p) => sum + p.currentStock, 0)
  const lowStockCount = products.filter((p) => p.currentStock <= p.minStockThreshold).length

  const dynamicKpis: (KpiItem & { numericValue: number; prefix?: string })[] = [
    {
      id: 'kpi-today-sales',
      title: "Today's Sales",
      value: `₹${todaySalesTotal.toLocaleString('en-IN')}`,
      numericValue: todaySalesTotal,
      prefix: '₹',
      changePercent: 18.4,
      trend: 'up',
      changeLabel: 'vs yesterday',
      iconName: 'ShoppingCart',
      iconBgColor: 'bg-[#2B221C] text-[#E8C99B]',
      iconColor: '#E8C99B',
    },
    {
      id: 'kpi-total-bills',
      title: 'Total Bills',
      value: String(todayBillsCount),
      numericValue: todayBillsCount,
      changePercent: 11.8,
      trend: 'up',
      changeLabel: 'vs yesterday',
      iconName: 'Receipt',
      iconBgColor: 'bg-[#F6F1EA] text-[#4A3B31]',
      iconColor: '#4A3B31',
    },
    {
      id: 'kpi-avg-bill',
      title: 'Avg. Bill Value',
      value: `₹${avgBillValue.toLocaleString('en-IN')}`,
      numericValue: avgBillValue,
      prefix: '₹',
      changePercent: 5.2,
      trend: 'up',
      changeLabel: 'vs yesterday',
      iconName: 'Coins',
      iconBgColor: 'bg-[#F6F1EA] text-[#4A3B31]',
      iconColor: '#4A3B31',
    },
    {
      id: 'kpi-total-products',
      title: 'Total Products',
      value: String(totalProductsCount),
      numericValue: totalProductsCount,
      changeLabel: 'Across all categories',
      iconName: 'Box',
      iconBgColor: 'bg-[#F6F1EA] text-[#4A3B31]',
      iconColor: '#4A3B31',
    },
    {
      id: 'kpi-available-stock',
      title: 'Available Stock',
      value: totalStockCount.toLocaleString('en-IN'),
      numericValue: totalStockCount,
      changeLabel: 'In warehouse & racks',
      iconName: 'PackageCheck',
      iconBgColor: 'bg-[#F6F1EA] text-[#4A3B31]',
      iconColor: '#4A3B31',
    },
    {
      id: 'kpi-low-stock',
      title: 'Low Stock',
      value: String(lowStockCount),
      numericValue: lowStockCount,
      changeLabel: 'Requires reorder',
      iconName: 'AlertTriangle',
      iconBgColor: 'bg-rose-50 text-rose-600',
      iconColor: '#C73535',
      isAlert: lowStockCount > 0,
    },
  ]

  const bottomModuleCards = [
    {
      id: 'pos',
      title: 'Sales & Billing',
      subtitle: 'Create bills, manage sales',
      icon: ShoppingCart,
    },
    {
      id: 'inventory',
      title: 'Inventory',
      subtitle: 'Stock, low stock & updates',
      icon: Boxes,
    },
    {
      id: 'customers',
      title: 'Customers',
      subtitle: 'CRM & purchase history',
      icon: Users,
    },
    {
      id: 'reports',
      title: 'Reports',
      subtitle: 'Sales, stock & performance',
      icon: BarChart3,
    },
    {
      id: 'gifts',
      title: 'Promotions',
      subtitle: 'Discounts & offers',
      icon: Tag,
    },
    {
      id: 'staff',
      title: 'Staff',
      subtitle: 'Attendance & roles',
      icon: UserCheck,
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Store, tax, printer & more',
      icon: Settings,
    },
  ]

  return (
    <div className="p-3 sm:p-5 space-y-4 max-w-[1720px] mx-auto animate-entrance">
      {/* 1. HERO WELCOME BANNER WITH BLENDED CLOTHING RACK PHOTO */}
      <div className="relative rounded-2xl overflow-hidden bg-[#FAF6F0] border border-[#EAE2D6] shadow-xs min-h-[104px] flex flex-col sm:flex-row sm:items-center sm:justify-between px-5 py-4 gap-3">
        {/* Right-aligned sunlit wardrobe photo smoothly faded to warm linen */}
        <div className="hidden md:block absolute inset-y-0 right-0 w-[52%] pointer-events-none select-none overflow-hidden">
          <img
            src={bannerRackImg}
            alt="Alan Clothing Wardrobe"
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF6F0] via-[#FAF6F0]/65 to-transparent" />
        </div>

        {/* Left Greeting */}
        <div className="relative z-10 min-w-0">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#9C7A54] block mb-0.5">
            Welcome Back
          </span>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-[26px] font-black text-[#1A1411] tracking-tight leading-tight">
              <TypewriterGreeting userName={currentUser?.name || 'Store Admin'} />
            </h2>
            <span className="text-xl sm:text-2xl animate-pulse">👋</span>
          </div>
          <p className="text-xs sm:text-[13px] text-[#6E655D] font-medium mt-0.5">
            Here's what's happening at Alan Clothing today.
          </p>
        </div>

        {/* Right Floating Date Pill + Refresh Button */}
        <div className="relative z-10 flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={handleRefresh}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/95 backdrop-blur-sm border border-[#E5DDD0] rounded-xl text-xs font-bold text-[#1A1411] hover:bg-white transition shadow-sm cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-[#B88246]" />
            <span>{selectedDate}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#6E655D]" />
          </button>

          <button
            onClick={handleRefresh}
            title="Refresh Store Data"
            className="p-2 bg-white/95 backdrop-blur-sm border border-[#E5DDD0] rounded-xl text-[#6E655D] hover:text-[#1A1411] hover:bg-white transition shadow-sm cursor-pointer"
          >
            <RotateCcw
              className={`h-4 w-4 transition-transform duration-300 ${
                isRefreshing ? 'animate-spin text-[#B88246]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* 2. 6 REAL-TIME KPI CARDS (ESPRESSO HERO SALES CARD + 5 CLEAN CARDS) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {isRefreshing
          ? Array.from({ length: 6 }).map((_, i) => <StatCardSkeleton key={i} />)
          : dynamicKpis.map((kpi, idx) => (
              <div
                key={kpi.id}
                className="animate-in fade-in slide-in-from-bottom-2 duration-300"
                style={{ animationDelay: `${idx * 40}ms` }}
              >
                <KpiCard
                  item={kpi}
                  numericValue={kpi.numericValue}
                  prefix={kpi.prefix}
                  onClick={() => {
                    if (kpi.id === 'kpi-low-stock') onOpenLowStock()
                    if (kpi.id === 'kpi-total-bills') onViewAllTransactions()
                    if (kpi.id === 'kpi-today-sales') onNavigate?.('reports')
                    if (kpi.id === 'kpi-total-products') onNavigate?.('products')
                    if (kpi.id === 'kpi-available-stock') onNavigate?.('inventory')
                  }}
                />
              </div>
            ))}
      </div>

      {/* 3. MIDDLE BENTO ROW: SALES OVERVIEW (5) + CATEGORY DONUT (4) + NEW COLLECTION HERO (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 flex flex-col">
          {isRefreshing ? <ChartSkeleton /> : <SalesChart />}
        </div>

        <div className="lg:col-span-4 flex flex-col">
          {isRefreshing ? <ChartSkeleton /> : <CategoryDonutChart />}
        </div>

        {/* New Collection Editorial Fashion Portrait Card */}
        <div className="lg:col-span-3 flex flex-col">
          <div
            onClick={() => onNavigate?.('pos')}
            className="relative rounded-2xl overflow-hidden border border-[#2C231D] bg-[#161210] shadow-md group cursor-pointer flex-1 min-h-[240px] flex flex-col justify-between p-5 text-white"
          >
            <img
              src={collectionHeroImg}
              alt="New Collection Menswear"
              className="absolute inset-0 w-full h-full object-cover object-right group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#14100E] via-[#14100E]/65 to-transparent" />

            <div className="relative z-10 max-w-[65%]">
              <h3 className="text-2xl font-serif font-bold text-white leading-tight tracking-tight">
                New
                <br />
                Collection
              </h3>
              <p className="text-xs font-medium text-[#E8C99B] mt-2">
                Now In-Store
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between gap-2 mt-4">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onNavigate?.('pos')
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gold-gradient hover:brightness-105 text-[#1A1410] font-black text-xs shadow-lg transition cursor-pointer group-hover:translate-x-0.5"
              >
                <span>Shop Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenGiftSchemes()
                }}
                className="px-2.5 py-1.5 rounded-full bg-[#181412]/80 hover:bg-[#181412] border border-[#C89B62]/40 text-[#E8C99B] text-[10.5px] font-bold backdrop-blur-sm transition cursor-pointer"
                title="View Loyalty & Gift Offers"
              >
                Offers
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. THIRD ROW: RECENT TRANSACTIONS (4) + BEST SELLING PRODUCTS (4) + STOCK ALERTS (4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 flex flex-col">
          {isRefreshing ? (
            <TableSkeleton rows={4} />
          ) : (
            <RecentTransactionsTable
              onViewAll={onViewAllTransactions}
              onSelectTransaction={onSelectTransaction}
            />
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col">
          {isRefreshing ? <TableSkeleton rows={4} /> : <BestSellingProducts />}
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <StockAlertsCard onViewProducts={() => onNavigate?.('inventory')} />
        </div>
      </div>

      {/* 5. QUICK ACTIONS HORIZONTAL BAR */}
      <div className="pos-card px-4 py-3 flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 pr-2 border-r border-[#EAE2D6]">
          <Zap className="h-4 w-4 text-[#B88246]" />
          <span className="text-xs font-extrabold text-[#1A1411]">Quick Actions</span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate?.('pos')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-gradient hover:brightness-105 text-[#1A1410] font-black text-xs shadow-sm transition cursor-pointer active:scale-95"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          <span>New Bill (F1)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenSearch) onOpenSearch()
            else onNavigate?.('pos')
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <Barcode className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>Scan Product (F2)</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('products')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <PlusSquare className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>Add Product</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('inventory')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>Stock Update</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('purchase')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <Truck className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>Purchase / GRN</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('returns')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>Return / Exchange</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('reports')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#E5DDD0] text-[#1A1411] font-bold text-xs transition cursor-pointer"
        >
          <BarChart3 className="h-3.5 w-3.5 text-[#6E655D]" />
          <span>View Reports</span>
        </button>
      </div>

      {/* 6. BOTTOM DARK ESPRESSO MODULE SHORTCUT CARDS (7 MODULES) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pb-2">
        {bottomModuleCards.map((mod) => {
          const Icon = mod.icon
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate?.(mod.id)}
              className="rounded-2xl p-3.5 bg-gradient-to-br from-[#1C1613] to-[#29211B] hover:from-[#261E19] hover:to-[#352A22] border border-[#3B2E25] text-left flex items-center gap-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-xl bg-[#2F251F] border border-[#C89B62]/30 text-[#E8C99B] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate leading-tight">
                  {mod.title}
                </div>
                <div className="text-[10px] text-[#A3988E] truncate mt-0.5">
                  {mod.subtitle}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
