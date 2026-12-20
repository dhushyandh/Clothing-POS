import React, { useState, useEffect } from 'react'
import { AppShell } from './components/layout/AppShell'
import { SplashScreen } from './components/layout/SplashScreen'
import { DashboardPage } from './pages/DashboardPage'
import { PosBillingPage } from './pages/PosBillingPage'
import { ProductsPage } from './pages/ProductsPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { InventoryPage } from './pages/InventoryPage'
import { PurchaseInwardPage } from './pages/PurchaseInwardPage'
import { VendorsPage } from './pages/VendorsPage'
import { CustomersPage } from './pages/CustomersPage'
import { ReturnsPage } from './pages/ReturnsPage'
import { GiftSchemesPage } from './pages/GiftSchemesPage'
import { QrRewardsPage } from './pages/QrRewardsPage'
import { StaffPage } from './pages/StaffPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { LoginPage } from './pages/LoginPage'
import { PublicRewardPage } from './pages/PublicRewardPage'
import { PublicPromoPage } from './pages/PublicPromoPage'
import { ReceiptPreviewModal } from './components/modals/ReceiptPreviewModal'
import { QuickSearchDialog } from './components/modals/QuickSearchDialog'
import { VendorDuesModal } from './components/modals/VendorDuesModal'
import { LowStockModal } from './components/modals/LowStockModal'
import { GiftSchemesModal } from './components/modals/GiftSchemesModal'
import { ViewAllTransactionsModal } from './components/modals/ViewAllTransactionsModal'
import { useAuthStore } from './stores/authStore'
import { usePosStore } from './stores/posStore'
import { Toaster } from 'sonner'

export default function App() {
  const publicRewardToken = React.useMemo(() => {
    if (typeof window === 'undefined') return null
    const match = window.location.pathname.match(/^\/reward\/([^/]+)\/?$/)
    if (match?.[1]) return decodeURIComponent(match[1])
    const params = new URLSearchParams(window.location.search)
    const qp = params.get('rewardToken')
    return qp ? qp.trim() : null
  }, [])

  const publicPromoSlug = React.useMemo(() => {
    if (typeof window === 'undefined') return null
    const match = window.location.pathname.match(/^\/promo\/([^/]+)\/?$/)
    if (match?.[1]) return decodeURIComponent(match[1])
    const params = new URLSearchParams(window.location.search)
    const qp = params.get('promo')
    return qp ? qp.trim() : null
  }, [])

  const { isAuthenticated, currentUser, checkUrlForOAuthCode } = useAuthStore()
  const { setCurrentCashier, staff, settings, syncWithCloudDatabase } = usePosStore()
  const [showSplash, setShowSplash] = useState(true)
  const [activeNav, setActiveNav] = useState('dashboard')

  // Automatically hydrate all live store data from Neon PostgreSQL cloud database on startup (skip on public reward pass)
  useEffect(() => {
    if (publicRewardToken || publicPromoSlug) return
    syncWithCloudDatabase()
      .then((res) => {
        if (res.success) {
          console.log('[Neon PostgreSQL] Cloud database hydration successful:', res.message)
        } else {
          console.warn('[Neon PostgreSQL] Running with local offline cache:', res.message)
        }
      })
      .catch((err) => {
        console.warn('[Neon PostgreSQL] Auto-sync background notice:', err)
      })
  }, [syncWithCloudDatabase])

  // Sync cashier when user logs in
  useEffect(() => {
    if (currentUser) {
      const matched = staff.find(
        (s) =>
          s.name.toLowerCase().includes(currentUser.name.toLowerCase()) ||
          (currentUser.role === 'Admin' && (s.role === 'Admin' || s.role === 'admin')) ||
          (currentUser.role.includes('Cashier') && (s.role.includes('Cashier') || s.role === 'cashier'))
      )
      if (matched) {
        setCurrentCashier(matched)
      }
    }
  }, [currentUser, staff, setCurrentCashier])

  // Check URL search parameters for Google OAuth callback code
  useEffect(() => {
    checkUrlForOAuthCode()
  }, [checkUrlForOAuthCode])

  // Modals state
  const [selectedTx, setSelectedTx] = useState<any | null>(null)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isVendorDuesOpen, setIsVendorDuesOpen] = useState(false)
  const [isLowStockOpen, setIsLowStockOpen] = useState(false)
  const [isGiftSchemesOpen, setIsGiftSchemesOpen] = useState(false)
  const [isAllTransactionsOpen, setIsAllTransactionsOpen] = useState(false)

  // Keyboard shortcut listener for F1 (POS Billing), F2 (Dashboard), & Ctrl+K (Search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault()
        setActiveNav('pos')
      }
      if (e.key === 'F2') {
        e.preventDefault()
        setActiveNav('dashboard')
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleTestPrint = async () => {
    const isElectron = typeof window !== 'undefined' && 'electronAPI' in window
    if (isElectron) {
      try {
        await (window as any).electronAPI.testPrint({
          printerName: settings?.receiptPrinterName || undefined,
          widthMm: settings?.printerWidth || 80,
        })
        alert('Test receipt dispatched to USB thermal printer.')
      } catch (err) {
        console.error(err)
        alert('Printer communication error. Check USB connection.')
      }
    } else {
      setSelectedTx({
        id: 'test-print',
        invoiceNo: 'INV-2026-001043',
        customerName: 'Walk-in Customer',
        amount: 2150,
        grandTotal: 2150,
        paymentMethod: 'Card',
        timestamp: new Date().toLocaleTimeString('en-IN'),
        itemsCount: 8,
        items: [
          { productName: 'TRAK PANT', qty: 2, mrp: 420, price: 320, total: 640 },
          { productName: 'T SHART', qty: 2, mrp: 350, price: 250, total: 500 },
          { productName: 'SHADS', qty: 2, mrp: 315, price: 240, total: 480 },
          { productName: 'T SHART', qty: 1, mrp: 375, price: 280, total: 280 },
          { productName: 'T SHART', qty: 1, mrp: 315, price: 250, total: 250 },
        ],
        billDiscount: 710,
        cashierName: 'Admin (ALN-01)',
      })
    }
  }

  // 0. Public mobile-friendly customer reward / influencer promo pass (no POS auth or splash required)
  if (publicRewardToken) {
    return <PublicRewardPage claimToken={publicRewardToken} />
  }
  if (publicPromoSlug) {
    return <PublicPromoPage slug={publicPromoSlug} />
  }

  // 1. Show Branded Splash Screen on First Load
  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />
  }

  // 2. Render Login screen if unauthenticated
  if (!isAuthenticated) {
    return (
      <>
        <Toaster
          position="top-center"
          richColors={false}
          closeButton={false}
          toastOptions={{
            style: {
              background: 'rgba(13, 17, 23, 0.96)',
              color: '#F8FAFC',
              border: '1px solid rgba(45, 56, 72, 0.9)',
              borderRadius: '9999px',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(201, 164, 90, 0.2)',
              padding: '8px 18px',
              fontSize: '12px',
              fontWeight: '500',
              backdropFilter: 'blur(12px)',
            },
          }}
        />
        <LoginPage />
      </>
    )
  }

  // 3. Render active module
  const renderCurrentView = () => {
    switch (activeNav) {
      case 'pos':
        return (
          <PosBillingPage
            onPrintReceipt={(sale) => setSelectedTx(sale)}
            onNavigate={(pageId) => setActiveNav(pageId)}
          />
        )
      case 'products':
        return <ProductsPage />
      case 'categories':
        return <CategoriesPage />
      case 'inventory':
        return <InventoryPage />
      case 'purchase':
        return <PurchaseInwardPage />
      case 'vendors':
        return <VendorsPage />
      case 'customers':
        return <CustomersPage />
      case 'returns':
        return <ReturnsPage />
      case 'gifts':
        return <GiftSchemesPage />
      case 'qr-rewards':
        return <QrRewardsPage />
      case 'staff':
        return <StaffPage />
      case 'reports':
        return <ReportsPage />
      case 'settings':
        return <SettingsPage onTestPrint={handleTestPrint} />
      case 'dashboard':
      default:
        return (
          <DashboardPage
            onSelectTransaction={(tx) => setSelectedTx(tx)}
            onViewAllTransactions={() => setIsAllTransactionsOpen(true)}
            onOpenVendorDues={() => setIsVendorDuesOpen(true)}
            onOpenLowStock={() => setIsLowStockOpen(true)}
            onOpenGiftSchemes={() => setIsGiftSchemesOpen(true)}
            onNavigate={(pageId) => setActiveNav(pageId)}
            onOpenSearch={() => setIsSearchOpen(true)}
          />
        )
    }
  }

  return (
    <>
      <Toaster
        position="top-center"
        richColors={false}
        closeButton={false}
        toastOptions={{
          style: {
            background: 'rgba(13, 17, 23, 0.96)',
            color: '#F8FAFC',
            border: '1px solid rgba(45, 56, 72, 0.9)',
            borderRadius: '9999px',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(201, 164, 90, 0.2)',
            padding: '8px 18px',
            fontSize: '12px',
            fontWeight: '500',
            backdropFilter: 'blur(12px)',
          },
        }}
      />
      <AppShell
        activeNav={activeNav}
        onSelectNav={(id) => setActiveNav(id)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenNotifications={() => setIsAllTransactionsOpen(true)}
        onTestPrint={handleTestPrint}
      >
      {renderCurrentView()}

      {/* Global Modals */}
      <ReceiptPreviewModal
        isOpen={!!selectedTx}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
      />

      <QuickSearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <VendorDuesModal
        isOpen={isVendorDuesOpen}
        onClose={() => setIsVendorDuesOpen(false)}
      />

      <LowStockModal
        isOpen={isLowStockOpen}
        onClose={() => setIsLowStockOpen(false)}
      />

      <GiftSchemesModal
        isOpen={isGiftSchemesOpen}
        onClose={() => setIsGiftSchemesOpen(false)}
      />

      <ViewAllTransactionsModal
        isOpen={isAllTransactionsOpen}
        onClose={() => setIsAllTransactionsOpen(false)}
        onSelectTransaction={(tx) => {
          setIsAllTransactionsOpen(false)
          setSelectedTx(tx)
        }}
      />
    </AppShell>
    </>
  )
}
