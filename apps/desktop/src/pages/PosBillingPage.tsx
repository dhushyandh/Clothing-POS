import React, { useState, useRef, useEffect } from 'react'
import QRCode from 'qrcode'
import {
  Search,
  Barcode,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  Printer,
  Gift,
  X,
  CreditCard,
  Smartphone,
  Banknote,
  Layers,
  ArrowRight,
  MessageSquare,
  AlertCircle,
  Tag,
  Clock,
  Calendar,
  Percent,
  StickyNote,
  Heart,
  ScanLine,
  ShoppingBag,
  ShoppingCart,
  ChevronDown,
  User,
  Check,
  RotateCcw,
  Sparkles,
  LayoutGrid,
  List,
  Phone,
  UserPlus,
  QrCode,
  ShieldCheck,
  AlertTriangle,
  Ticket,
  Lock,
} from 'lucide-react'
import { usePosStore, Product, ProductVariant, Customer, Sale } from '../stores/posStore'
import { useAuthStore } from '../stores/authStore'
import { couponsApi } from '../services/api/apiClient'
import { CopyableInvoice } from '../components/common/CopyableInvoice'
import { openWhatsAppReceipt } from '../utils/whatsapp'
import { playScanSuccessSound, playScanErrorSound } from '../utils/barcodeUtils'
import { ProductGarmentVisual } from '../components/pos/ProductGarmentVisual'
import { BarcodeLabelPrintModal } from '../components/modals/BarcodeLabelPrintModal'
import { ClaimGiftModal } from '../components/modals/ClaimGiftModal'
import {
  ApplyCouponModal,
  type AppliedCouponDetails,
} from '../components/modals/ApplyCouponModal'
import giftBoxImg from '../assets/gift-box.png'
import alanLogoImg from '../assets/alan-logo.png'
import { toast } from 'sonner'

interface PosBillingPageProps {
  onPrintReceipt: (tx: any) => void
  onNavigate?: (pageId: string) => void
}

export const PosBillingPage: React.FC<PosBillingPageProps> = ({ onPrintReceipt, onNavigate }) => {
  const {
    products,
    categories,
    customers,
    activeCart,
    heldBills,
    selectedCustomer,
    billDiscountPercent,
    currentCashier,
    giftSchemes,
    settings,
    claimedGift,
    voucherDiscountAmount,
    resolveBarcodeScan,
    addToCart,
    removeFromCart,
    updateCartItemQty,
    setBillDiscountPercent,
    setSelectedCustomer,
    clearCart,
    holdCurrentBill,
    resumeHeldBill,
    deleteHeldBill,
    completeCheckout,
    addCustomer,
    claimGift,
    removeClaimedGift,
    claimVoucherDiscount,
    clearVoucherDiscount,
    updateSettings,
  } = usePosStore()

  const { serverAuthenticated, currentUser } = useAuthStore()
  const [barcodeInput, setBarcodeInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [isHeldBillsModalOpen, setIsHeldBillsModalOpen] = useState(false)
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false)
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false)
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false)
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false)
  const [billNotes, setBillNotes] = useState('')
  const [favorites, setFavorites] = useState<Record<string, boolean>>({ 'prod-m1': true })
  const [isBarcodePrintModalOpen, setIsBarcodePrintModalOpen] = useState(false)
  const [barcodePrintProduct, setBarcodePrintProduct] = useState<Product | null>(null)

  // Live time ticker
  const [currentTimeStr, setCurrentTimeStr] = useState('')
  const [currentDateStr, setCurrentDateStr] = useState('')

  // Mobile Segmented Tab Switcher (< lg:)
  const [mobileTab, setMobileTab] = useState<'catalog' | 'cart'>('catalog')
  const [mobileViewMode, setMobileViewMode] = useState<'grid' | 'list'>('grid')

  // Last Scanned Row Highlight (for micro-interaction feedback)
  const [lastScannedCartKey, setLastScannedCartKey] = useState<string | null>(null)

  // Fast Barcode Scan Feedback State
  const [scanFeedback, setScanFeedback] = useState<{
    message: string
    type: 'success' | 'error'
  } | null>(null)

  // Situation B: Fast Size Picker Popup State
  const [sizeSelectProduct, setSizeSelectProduct] = useState<Product | null>(null)

  // Completed Sale Success Modal State
  const [completedSale, setCompletedSale] = useState<Sale | null>(null)

  // Inline Customer Entry State
  const [inlinePhone, setInlinePhone] = useState('')
  const [inlineName, setInlineName] = useState('')
  const [isNewCustomerPrompt, setIsNewCustomerPrompt] = useState(false)

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Split'>('Cash')
  const [amountTendered, setAmountTendered] = useState<number>(0)
  const [splitDetails, setSplitDetails] = useState({ cash: 0, upi: 0, card: 0 })
  const [selectedGift, setSelectedGift] = useState<string>('')

  // ALAN Coupon, Custom Discount Auth & UPI Verification State
  const [isApplyCouponOpen, setIsApplyCouponOpen] = useState(false)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponDetails | null>(null)
  const [couponValidationError, setCouponValidationError] = useState<string | null>(null)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>('')
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('')
  const [upiConfirmedByCashier, setUpiConfirmedByCashier] = useState<boolean>(false)
  const [inlineUpiId, setInlineUpiId] = useState<string>('')
  const [customDiscountInput, setCustomDiscountInput] = useState<number>(0)
  const [discountAuthorizedBy, setDiscountAuthorizedBy] = useState<string | null>(null)
  const [ownerSecretInput, setOwnerSecretInput] = useState<string>('')
  const [ownerAuthError, setOwnerAuthError] = useState<string>('')
  const [verifyingOwner, setVerifyingOwner] = useState<boolean>(false)

  const barcodeInputRef = useRef<HTMLInputElement>(null)

  // Ticker for current date & time
  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date()
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      const dateFormatted = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`

      let hours = now.getHours()
      const minutes = String(now.getMinutes()).padStart(2, '0')
      const ampm = hours >= 12 ? 'PM' : 'AM'
      hours = hours % 12 || 12
      const timeFormatted = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`

      setCurrentDateStr(dateFormatted)
      setCurrentTimeStr(timeFormatted)
    }

    updateDateTime()
    const timer = setInterval(updateDateTime, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    barcodeInputRef.current?.focus()
  }, [])

  // Global Keyboard Shortcuts (F2: Scan Barcode, F6: Hold, F9: Proceed to Payment)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        barcodeInputRef.current?.focus()
        barcodeInputRef.current?.select()
      } else if (e.key === 'F6') {
        e.preventDefault()
        if (activeCart.length > 0) {
          holdCurrentBill()
          toast.info('Bill placed on hold (F6)')
        }
      } else if (e.key === 'F9') {
        e.preventDefault()
        if (activeCart.length > 0) {
          setIsPaymentModalOpen(true)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeCart.length, holdCurrentBill])

  // Auto-dismiss scan feedback after 2.5 seconds
  useEffect(() => {
    if (scanFeedback) {
      const timer = setTimeout(() => setScanFeedback(null), 2500)
      return () => clearTimeout(timer)
    }
  }, [scanFeedback])

  // Clear scanned cart row highlight after 400ms
  useEffect(() => {
    if (lastScannedCartKey) {
      const timer = setTimeout(() => setLastScannedCartKey(null), 400)
      return () => clearTimeout(timer)
    }
  }, [lastScannedCartKey])

  // Financial Calculations (supports 1-100% custom discount, coupon & zero-value invoices)
  const subtotal = activeCart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0)
  const itemDiscountTotal = activeCart.reduce((sum, item) => sum + item.discountAmount * item.qty, 0)
  const netBeforeBillDiscount = Math.max(0, subtotal - itemDiscountTotal - voucherDiscountAmount)
  const billDiscountAmount = Number(((netBeforeBillDiscount * billDiscountPercent) / 100).toFixed(2))
  const netAfterManual = Math.max(0, netBeforeBillDiscount - billDiscountAmount)
  const couponDiscountAmount =
    appliedCoupon && !couponValidationError
      ? Math.min(netAfterManual, appliedCoupon.discountAmountRupees)
      : 0
  const taxableAmount = Math.max(0, netAfterManual - couponDiscountAmount)

  const rawTaxTotal = activeCart.reduce((acc, item) => {
    if (item.product.id.startsWith('gift-')) return acc
    const itemNet = (item.unitPrice - item.discountAmount) * item.qty
    return acc + (itemNet * item.product.gstPercent) / 100
  }, 0)
  const taxScale = Math.max(0, Math.min(1, taxableAmount / Math.max(1, subtotal - itemDiscountTotal)))
  const taxTotal = Number((rawTaxTotal * taxScale).toFixed(2))

  const calculatedTotal = Math.max(0, taxableAmount + taxTotal)
  const grandTotal = settings.roundingEnabled ? Math.round(calculatedTotal) : Number(calculatedTotal.toFixed(2))

  const totalItemsCount = activeCart.length
  const totalQuantityCount = activeCart.reduce((sum, item) => sum + item.qty, 0)
  const totalSavings =
    itemDiscountTotal + billDiscountAmount + voucherDiscountAmount + couponDiscountAmount

  // Generate dynamic UPI QR with exact bill amount & invoice reference when UPI payment is selected
  useEffect(() => {
    const activeUpi = (settings.upiId || '').trim()
    const amountDue =
      paymentMethod === 'UPI'
        ? grandTotal
        : paymentMethod === 'Split' && splitDetails.upi > 0
        ? splitDetails.upi
        : 0

    if (!isPaymentModalOpen || !activeUpi || amountDue <= 0) {
      setUpiQrDataUrl('')
      return
    }

    const invRef = `${settings.invoicePrefix}${String(usePosStore.getState().sales.length + 4329).padStart(6, '0')}`
    const merchantName = settings.merchantUpiName || 'ALAN'
    const upiUri = `upi://pay?pa=${encodeURIComponent(activeUpi)}&pn=${encodeURIComponent(merchantName)}&am=${amountDue.toFixed(2)}&cu=INR&tn=${encodeURIComponent(invRef)}`
    QRCode.toDataURL(upiUri, { width: 200, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => setUpiQrDataUrl(url))
      .catch(() => setUpiQrDataUrl(''))
  }, [isPaymentModalOpen, paymentMethod, grandTotal, splitDetails.upi, settings.upiId, settings.merchantUpiName, settings.invoicePrefix])

  // Revalidate applied coupon read-only whenever cart, discount, or customer changes (never consumes coupon)
  useEffect(() => {
    if (!appliedCoupon) return
    const timer = setTimeout(async () => {
      try {
        const res = await couponsApi.validateCoupon({
          couponCode: appliedCoupon.couponCode,
          cartItems: activeCart.map((i) => ({
            productId: i.product.id,
            unitPrice: i.unitPrice,
            discountAmount: i.discountAmount,
            qty: i.qty,
            gstPercent: i.product.gstPercent,
          })),
          manualDiscountPercent: billDiscountPercent,
          hasGiftOrVoucher: Boolean(claimedGift || voucherDiscountAmount > 0),
          customerId: selectedCustomer?.id || null,
          customerPhone: selectedCustomer?.phone || inlinePhone || null,
        })

        if (res?.success && res.coupon) {
          setCouponValidationError(null)
          setAppliedCoupon(res.coupon)
        } else {
          setCouponValidationError(res?.error || 'Coupon is no longer eligible for this bill.')
        }
      } catch {
        setCouponValidationError('Coupon validation server unreachable.')
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [
    appliedCoupon?.couponCode,
    activeCart,
    billDiscountPercent,
    voucherDiscountAmount,
    claimedGift,
    selectedCustomer?.id,
    selectedCustomer?.phone,
    inlinePhone,
  ])

  const handleRemoveCoupon = () => {
    const code = appliedCoupon?.couponCode
    setAppliedCoupon(null)
    setCouponValidationError(null)
    setCheckoutIdempotencyKey('')
    if (code) toast.info(`Removed coupon ${code}`)
  }

  // Find eligible free gifts based on grand total
  const eligibleGifts = giftSchemes
    .filter((g) => g.active && g.stock > 0 && grandTotal >= g.threshold)
    .sort((a, b) => b.threshold - a.threshold)

  useEffect(() => {
    if (eligibleGifts.length > 0 && !selectedGift) {
      setSelectedGift(`${eligibleGifts[0].giftName} (Threshold: ₹${eligibleGifts[0].threshold.toLocaleString('en-IN')})`)
    }
  }, [grandTotal, eligibleGifts, selectedGift])

  useEffect(() => {
    setAmountTendered(grandTotal)
    setSplitDetails({ cash: grandTotal, upi: 0, card: 0 })
  }, [grandTotal])

  // Barcode Handler (USB Scanner sends Enter key)
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const code = barcodeInput.trim()
    if (!code) return

    const res = resolveBarcodeScan(code)

    if (res.error || !res.product) {
      playScanErrorSound()
      setScanFeedback({
        type: 'error',
        message: res.error || `Barcode "${code}" not found.`,
      })
      return
    }

    // Situation B: Same Barcode Across Sizes with separate size inventory
    if (res.requiresVariantSelection) {
      playScanSuccessSound()
      setSizeSelectProduct(res.product)
      setBarcodeInput('')
      return
    }

    // Direct add (Situation A or pre-matched variant)
    const addResult = addToCart(res.product, 1, res.matchedVariant)
    if (!addResult.success) {
      playScanErrorSound()
      setScanFeedback({
        type: 'error',
        message: addResult.error || 'Out of stock.',
      })
    } else {
      playScanSuccessSound()
      const cartKey = `${res.product.id}_${res.matchedVariant?.size || 'main'}`
      setLastScannedCartKey(cartKey)

      const variantSuffix = res.matchedVariant ? ` (${res.matchedVariant.size})` : ''
      setScanFeedback({
        type: 'success',
        message: `+1 ${res.product.name}${variantSuffix}`,
      })
      setBarcodeInput('')
      barcodeInputRef.current?.focus()
    }
  }

  // Click on catalog product card
  const handleProductCardClick = (product: Product) => {
    if (product.currentStock <= 0) return

    // Situation B check
    if (product.hasSeparateSizeStock && product.variants && product.variants.length > 1) {
      setSizeSelectProduct(product)
      return
    }

    const res = addToCart(product, 1)
    if (res.success) {
      playScanSuccessSound()
      const cartKey = `${product.id}_main`
      setLastScannedCartKey(cartKey)
      setScanFeedback({ type: 'success', message: `+1 ${product.name}` })
    } else {
      playScanErrorSound()
      setScanFeedback({ type: 'error', message: res.error || 'Out of stock.' })
    }
  }

  // Choose size in Situation B popup
  const handleSelectSize = (variant: ProductVariant) => {
    if (!sizeSelectProduct) return

    const res = addToCart(sizeSelectProduct, 1, variant)
    if (res.success) {
      playScanSuccessSound()
      const cartKey = `${sizeSelectProduct.id}_${variant.size}`
      setLastScannedCartKey(cartKey)
      setScanFeedback({
        type: 'success',
        message: `+1 ${sizeSelectProduct.name} - Size ${variant.size}`,
      })
      setSizeSelectProduct(null)
      barcodeInputRef.current?.focus()
    } else {
      playScanErrorSound()
      toast.error(res.error || 'Selected size is out of stock.')
    }
  }

  // Toggle card favorite heart
  const toggleFavorite = (e: React.MouseEvent, productId: string) => {
    e.stopPropagation()
    setFavorites((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }))
  }

  // Inline Customer typing handler
  const handlePhoneInputChange = (val: string) => {
    setInlinePhone(val)
    const digits = val.replace(/\D/g, '')

    if (digits.length >= 7) {
      const found = customers.find((c) => c.phone.includes(digits) || digits.includes(c.phone))
      if (found) {
        setSelectedCustomer(found)
        setIsNewCustomerPrompt(false)
        setInlineName(found.name)
        return
      }
    }

    if (digits.length >= 10) {
      setSelectedCustomer(null)
      setIsNewCustomerPrompt(true)
    } else {
      setSelectedCustomer(null)
      setIsNewCustomerPrompt(false)
    }
  }

  const handleInlineCustomerSave = () => {
    const digits = inlinePhone.replace(/\D/g, '')
    if (!digits && !inlineName.trim()) {
      toast.error('Please enter customer phone number or name')
      return
    }

    // Check if customer already exists by phone
    const existing = digits ? customers.find((c) => c.phone === digits) : null
    if (existing) {
      setSelectedCustomer(existing)
      setInlinePhone(existing.phone)
      setInlineName(existing.name)
      setIsNewCustomerPrompt(false)
      setIsCustomerModalOpen(false)
      toast.success(`Attached Customer: ${existing.name}`)
      return
    }

    const nameToSave = inlineName.trim() || (digits ? `Customer ${digits.slice(-4)}` : 'Valued Shopper')
    const newCust = addCustomer({
      name: nameToSave,
      phone: digits || '9999999999',
    })
    setSelectedCustomer(newCust)
    setInlinePhone(newCust.phone)
    setInlineName(newCust.name)
    setIsNewCustomerPrompt(false)
    setIsCustomerModalOpen(false)
    toast.success(`Customer Added & Attached: ${newCust.name}`)
  }

  const handleClearCustomer = () => {
    setSelectedCustomer(null)
    setInlinePhone('')
    setInlineName('')
    setIsNewCustomerPrompt(false)
  }

  // Filter Catalog Products
  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'all' || p.categoryId === selectedCategory
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesCat && matchesSearch && p.status === 'active'
  })

  // Handle final checkout (Atomic Server Transaction when ALAN Coupon attached)
  const handleConfirmPayment = async () => {
    if (activeCart.length === 0 || isProcessingPayment) return

    setIsProcessingPayment(true)
    try {
      if (appliedCoupon && couponValidationError) {
        toast.error(couponValidationError)
        return
      }
      if (grandTotal > 0 && paymentMethod === 'UPI' && !upiConfirmedByCashier) {
        toast.error('Please verify actual UPI payment receipt before finalizing the invoice.')
        return
      }

      let currentCustomer = selectedCustomer
      const digits = inlinePhone.replace(/\D/g, '')

      // If cashier entered a phone number or name without manually clicking 'Attach'
      if (!currentCustomer && (digits.length >= 7 || inlineName.trim())) {
        const existing = digits ? customers.find((c) => c.phone === digits) : null
        if (existing) {
          currentCustomer = existing
          setSelectedCustomer(existing)
        } else {
          const nameToSave = inlineName.trim() || (digits ? `Customer ${digits.slice(-4)}` : 'Valued Shopper')
          currentCustomer = addCustomer({
            name: nameToSave,
            phone: digits || '9999999999',
          })
          setSelectedCustomer(currentCustomer)
        }
      }

      const effectiveMethod = grandTotal === 0 ? 'Zero-Value Invoice' : paymentMethod

      if (appliedCoupon) {
        if (!serverAuthenticated) {
          toast.error('Coupon validation service unavailable. Restricted coupons cannot be redeemed offline.')
          return
        }

        const idemKey =
          checkoutIdempotencyKey || `cpn-${currentInvoiceNo}-${Date.now()}`
        if (!checkoutIdempotencyKey) setCheckoutIdempotencyKey(idemKey)

        const salePayload = {
          id: `sale-${Date.now()}`,
          invoiceNo: currentInvoiceNo,
          billingMode: 'GST',
          date: `Today, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
          customerId: currentCustomer?.id || null,
          customerName: currentCustomer?.name || inlineName.trim() || 'Walk-in Customer',
          customerPhone: currentCustomer?.phone || digits || null,
          manualDiscountPercent: billDiscountPercent,
          discountAuthorizedBy: discountAuthorizedBy || (billDiscountPercent > 0 && currentUser?.role === 'Admin' ? currentUser.name : null),
          voucherDiscountAmount,
          roundingEnabled: settings.roundingEnabled,
          paymentMethod: effectiveMethod,
          splitDetails: paymentMethod === 'Split' && grandTotal > 0 ? splitDetails : undefined,
          claimedGift: selectedGift || claimedGift?.name || null,
          notes: billNotes || null,
          customerVisitsCount: currentCustomer ? (currentCustomer.totalVisits || 0) + 1 : 1,
          customerLoyaltyPoints: currentCustomer?.loyaltyPoints || 0,
          items: activeCart.map((i) => ({
            productId: i.product.id,
            productName: i.selectedVariant
              ? `${i.product.name} (${i.selectedVariant.size})`
              : i.product.name,
            variantId: i.selectedVariant?.id,
            variantSize: i.selectedVariant?.size,
            sku: i.product.sku,
            barcode: i.barcodeSnapshot,
            price: i.unitPrice,
            unitPrice: i.unitPrice,
            qty: i.qty,
            discount: i.discountAmount,
            discountAmount: i.discountAmount,
            gstPercent: i.product.gstPercent,
            total: i.totalPrice,
          })),
        }

        let res: any
        try {
          res = await couponsApi.checkoutWithCoupon({
            idempotencyKey: idemKey,
            couponCode: appliedCoupon.couponCode,
            sale: salePayload,
          })
        } catch {
          toast.error('Connection failed. Invoice not finalized and coupon remains unused.')
          return
        }

        if (!res?.success || !res.checkout) {
          toast.error(res?.error || 'Coupon redemption rejected by server.')
          return
        }

        const cOut = res.checkout
        const sale = completeCheckout({
          method: effectiveMethod as any,
          splitDetails: paymentMethod === 'Split' && grandTotal > 0 ? splitDetails : undefined,
          giftAllocated: selectedGift || undefined,
          notes: billNotes || undefined,
          discountAuthorizedBy: discountAuthorizedBy || undefined,
          couponOverride: {
            couponId: cOut.couponId,
            couponCode: cOut.couponCode,
            couponName: cOut.couponName,
            influencerId: cOut.influencerId,
            influencerName: cOut.influencerName,
            discountPercent: cOut.discountPercent,
            couponDiscountRupees: cOut.couponDiscountRupees,
            manualDiscountPercent: cOut.manualDiscountPercent,
            discountAuthorizedBy: discountAuthorizedBy,
            subtotalRupees: cOut.subtotalRupees,
            taxRupees: cOut.taxRupees,
            grandTotalRupees: cOut.grandTotalRupees,
            totalSavingsRupees: cOut.totalSavingsRupees,
            totalBillDiscountRupees: cOut.totalBillDiscountRupees,
            serverPersisted: true,
          },
        })

        setAppliedCoupon(null)
        setCouponValidationError(null)
        setCheckoutIdempotencyKey('')
        setDiscountAuthorizedBy(null)
        setUpiConfirmedByCashier(false)
        setIsPaymentModalOpen(false)
        setCompletedSale(sale)
        handleClearCustomer()
        setBillNotes('')
        toast.success(`Invoice finalized • ${sale.invoiceNo} (Coupon: ${cOut.couponCode})`)
        return
      }

      // Standard Checkout (including zero-value 100% manual discount invoices)
      const sale = completeCheckout({
        method: effectiveMethod as any,
        splitDetails: paymentMethod === 'Split' && grandTotal > 0 ? splitDetails : undefined,
        giftAllocated: selectedGift || undefined,
        notes: billNotes || undefined,
        discountAuthorizedBy: discountAuthorizedBy || undefined,
      })

      setDiscountAuthorizedBy(null)
      setUpiConfirmedByCashier(false)
      setIsPaymentModalOpen(false)
      setCompletedSale(sale)
      handleClearCustomer()
      setBillNotes('')
      toast.success(
        sale.grandTotal === 0
          ? `Zero-Value Invoice Completed • ${sale.invoiceNo}`
          : `Completed Sale • ${sale.invoiceNo}`
      )
    } finally {
      setIsProcessingPayment(false)
    }
  }

  const handleStartNewBill = () => {
    setCompletedSale(null)
    clearCart()
    barcodeInputRef.current?.focus()
  }

  const currentInvoiceNo = `${settings.invoicePrefix}${String(usePosStore.getState().sales.length + 4329).padStart(6, '0')}`

  return (
    <div className="min-h-full lg:h-full flex flex-col p-2 sm:p-4 gap-2.5 sm:gap-3 bg-[#F4F6F8] select-none animate-in fade-in duration-200 overflow-visible lg:overflow-hidden">
      {/* 1. TOP HEADER BANNER (Ultra-Responsive & Touch Friendly) */}
      <div className="flex items-center justify-between gap-2 shrink-0 bg-white/90 backdrop-blur-sm px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl border border-[#E7E9ED] shadow-2xs">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#12833C] shadow-2xs shrink-0">
            <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-xl font-black text-[#17212B] tracking-tight truncate">
                POS Billing
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] sm:text-[11px] font-bold">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse" />
                Online
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-emerald-50/70 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                <Printer className="h-3.5 w-3.5 text-[#12833C]" />
                <span>Printer: Connected</span>
                <Check className="h-3 w-3 text-[#12833C]" />
              </span>
            </div>
            <p className="hidden sm:block text-[11px] sm:text-xs text-[#64748B] font-medium truncate">
              Scan barcode or search products to add to bill
            </p>
          </div>
        </div>

        {/* Right Header Actions: Return & Exchange, Print Labels, and Desktop Clock */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Return & Exchange Header Button */}
          <button
            type="button"
            onClick={() => onNavigate?.('returns')}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[11px] sm:text-xs font-bold transition cursor-pointer shadow-2xs active:scale-95"
            title="Open Return & Exchange Window"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-700" />
            <span className="hidden sm:inline">Return & Exchange</span>
            <span className="sm:hidden">Exchange</span>
          </button>

          {/* Print Labels Button */}
          <button
            type="button"
            onClick={() => {
              setBarcodePrintProduct(null)
              setIsBarcodePrintModalOpen(true)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 sm:py-1.5 bg-white border border-[#E7E9ED] rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer active:scale-95"
            title="Print Barcode Labels"
          >
            <Tag className="h-3.5 w-3.5 text-[#C9A45A]" />
            <span className="hidden md:inline">Print Labels</span>
          </button>

          {/* Desktop Live Date & Time pill */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-white border border-[#E7E9ED] rounded-xl text-xs font-semibold text-[#17212B] shadow-2xs">
            <Calendar className="h-3.5 w-3.5 text-[#C9A45A]" />
            <span className="text-[11px] font-bold text-slate-700">{currentDateStr || 'Tue, 17 Nov 2026'}</span>
            <span className="text-slate-300">|</span>
            <Clock className="h-3.5 w-3.5 text-[#12833C]" />
            <span className="text-[11px] font-mono font-bold text-slate-700">{currentTimeStr || '06:43 PM'}</span>
          </div>
        </div>
      </div>

      {/* MOBILE SEGMENTED TAB SWITCHER (< lg:) */}
      <div className="lg:hidden flex items-center bg-white border border-[#E7E9ED] p-1 rounded-xl shrink-0">
        <button
          onClick={() => setMobileTab('catalog')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'catalog'
              ? 'bg-[#0D1117] text-[#E5BB59] shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Barcode className="h-4 w-4" />
          <span>Catalog & Scan</span>
        </button>
        <button
          onClick={() => setMobileTab('cart')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'cart'
              ? 'bg-[#0D1117] text-[#E5BB59] shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Current Bill ({totalItemsCount})</span>
          <span className="font-mono text-emerald-600 font-extrabold ml-1">₹{grandTotal}</span>
        </button>
      </div>

      {/* 2. MAIN 2-PANEL POS INTERFACE */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0 overflow-visible lg:overflow-hidden">
        {/* ========================================================
            LEFT PANEL: DUAL SEARCH, CATEGORIES, 5-COL GRID & STATS
           ======================================================== */}
        <div
          className={`w-full lg:w-[61%] xl:w-[63%] flex flex-col bg-white rounded-2xl border border-[#E7E9ED] shadow-2xs overflow-visible lg:overflow-hidden lg:h-full ${
            mobileTab === 'cart' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Top Control Bar: Responsive Barcode & Search Inputs */}
          <div className="p-2.5 sm:p-3 border-b border-[#E7E9ED] space-y-2 shrink-0 bg-white">
            {/* Desktop Dual Barcode & Search Inputs (>= sm:) */}
            <div className="hidden sm:flex items-center gap-2">
              {/* Left Barcode Input with Gold Highlight Border */}
              <form onSubmit={handleBarcodeSubmit} className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#C9A45A]">
                  <Barcode className="h-5 w-5" />
                </div>
                <input
                  ref={barcodeInputRef}
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan or enter barcode..."
                  className="w-full pl-10 pr-9 py-2 bg-white border-2 border-[#C9A45A]/70 focus:border-[#C9A45A] focus:ring-2 focus:ring-[#C9A45A]/20 rounded-xl text-xs font-mono font-bold text-[#17212B] outline-none shadow-xs transition-all"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                  <ScanLine className="h-4 w-4 text-[#C9A45A]" />
                </div>
              </form>

              <span className="text-xs font-bold text-slate-400 uppercase px-0.5 shrink-0">
                or
              </span>

              {/* Right Search Input */}
              <div className="relative w-44 sm:w-56 shrink-0">
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#E7E9ED] focus:border-[#12833C] rounded-xl text-xs outline-none transition-colors"
                />
              </div>
            </div>

            {/* Mobile Unified Smart Search & Barcode Bar (< sm:) */}
            <div className="sm:hidden flex items-center gap-1.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (barcodeInput) handleBarcodeSubmit(e)
                }}
                className="flex-1 relative"
              >
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery || barcodeInput}
                  onChange={(e) => {
                    const val = e.target.value
                    setSearchQuery(val)
                    setBarcodeInput(val)
                  }}
                  placeholder="Search name, barcode, SKU..."
                  className="w-full pl-9 pr-9 py-2 bg-[#F8FAFC] border border-[#E7E9ED] focus:border-[#12833C] rounded-xl text-xs outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => barcodeInputRef.current?.focus()}
                  className="absolute right-2.5 top-2 text-[#C9A45A]"
                  title="Scan barcode"
                >
                  <Barcode className="h-4 w-4" />
                </button>
              </form>
            </div>

            {/* Scan Feedback Banner */}
            {scanFeedback && (
              <div
                className={`p-2 rounded-xl text-xs font-bold flex items-center justify-between animate-in fade-in slide-in-from-top-1 duration-150 ${
                  scanFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-50 text-rose-800 border border-rose-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {scanFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#12833C]" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-[#C73535]" />
                  )}
                  <span>{scanFeedback.message}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">USB Auto-Scan</span>
              </div>
            )}

            {/* Category Tabs & Mobile View Mode Toggle */}
            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none flex-1 touch-pan-x">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#0D1117] text-[#E5BB59] shadow-sm'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                      selectedCategory === cat.id
                        ? 'bg-[#0D1117] text-[#E5BB59] shadow-sm'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                    }`}
                  >
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>

              {/* Mobile View Toggle (Grid vs List) */}
              <div className="sm:hidden flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileViewMode('grid')}
                  className={`p-1.5 rounded-lg transition ${
                    mobileViewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileViewMode('list')}
                  className={`p-1.5 rounded-lg transition ${
                    mobileViewMode === 'list'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                  title="List View"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Product Cards Container: Full-page natural flow on mobile (< lg:), internal scroll on desktop (>= lg:) */}
          <div className="overflow-visible lg:overflow-y-auto lg:flex-1 overscroll-contain p-2.5 sm:p-3.5 pb-28 lg:pb-3.5">
            {/* 1. Mobile List View Mode (< sm:) */}
            {mobileViewMode === 'list' && (
              <div className="sm:hidden space-y-2">
                {filteredProducts.map((product) => {
                  const isOutOfStock = product.currentStock <= 0
                  const isFav = !!favorites[product.id]

                  return (
                    <div
                      key={product.id}
                      onClick={() => handleProductCardClick(product)}
                      className={`p-2.5 rounded-xl border bg-white flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition shadow-2xs ${
                        isOutOfStock
                          ? 'opacity-50 border-slate-200 bg-slate-50'
                          : 'border-[#E7E9ED] hover:border-[#12833C]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-slate-50/80 border border-slate-200/80 p-1 flex items-center justify-center shrink-0">
                          <ProductGarmentVisual product={product} className="h-10 w-10" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-[#17212B] truncate">{product.name}</h4>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                            <span className="font-mono">[{product.barcode}]</span>
                            <span>•</span>
                            <span className="font-semibold text-emerald-700">Stock: {product.currentStock}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-black text-[#17212B]">₹{product.sellingPrice}</div>
                        </div>
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleProductCardClick(product)
                          }}
                          className="w-7 h-7 rounded-lg bg-[#12833C] hover:bg-[#0e6d31] text-white flex items-center justify-center shadow-xs active:scale-90 transition cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 2. Grid View Mode (Default & on desktop) */}
            <div
              className={`${
                mobileViewMode === 'list' ? 'hidden sm:grid' : 'grid'
              } grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 auto-rows-max content-start`}
            >
              {filteredProducts.map((product) => {
                const isOutOfStock = product.currentStock <= 0
                const isFav = !!favorites[product.id]

                return (
                  <div
                    key={product.id}
                    onClick={() => handleProductCardClick(product)}
                    className={`bg-white rounded-xl sm:rounded-2xl border p-2 sm:p-2.5 transition-all duration-150 flex flex-col justify-between text-left cursor-pointer group relative shadow-2xs hover:shadow-md hover:border-[#12833C] active:scale-[0.98] ${
                      isOutOfStock
                        ? 'bg-slate-50/70 border-slate-200 opacity-60 cursor-not-allowed'
                        : 'border-[#E7E9ED]'
                    }`}
                  >
                    {/* Top Right Heart Favorite Button */}
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(e, product.id)}
                      className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 p-1 text-slate-300 hover:text-rose-500 rounded-full transition z-10 cursor-pointer"
                      title="Favorite item"
                    >
                      <Heart
                        className={`h-3.5 w-3.5 sm:h-4 sm:w-4 transition-colors ${
                          isFav ? 'text-rose-500 fill-rose-500' : 'text-slate-300'
                        }`}
                      />
                    </button>

                    {/* UNCROPPED Clothing Visual */}
                    <div className="w-full h-18 sm:h-22 xl:h-26 flex items-center justify-center p-1 rounded-lg sm:rounded-xl bg-slate-50/60 group-hover:bg-emerald-50/20 transition-colors mb-1.5">
                      <ProductGarmentVisual product={product} />
                    </div>

                    {/* Title & Price */}
                    <div className="min-w-0">
                      <h4 className="text-[11px] sm:text-[12px] font-bold text-[#17212B] line-clamp-1 group-hover:text-[#12833C] transition">
                        {product.name}
                      </h4>
                      <div className="text-xs sm:text-sm font-black text-[#17212B] num-tabular mt-0.5">
                        ₹{product.sellingPrice}
                      </div>
                    </div>

                    {/* Bottom Stock Badge & Action Buttons */}
                    <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-100">
                      <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/50">
                        {product.currentStock} left
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setBarcodePrintProduct(product)
                            setIsBarcodePrintModalOpen(true)
                          }}
                          className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg text-slate-400 hover:text-[#C9A45A] hover:bg-slate-100 flex items-center justify-center transition"
                          title="Print Barcode Labels"
                        >
                          <Tag className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleProductCardClick(product)
                          }}
                          className="w-6 h-6 sm:w-6 sm:h-6 rounded-lg bg-[#12833C] hover:bg-[#0e6d31] text-white flex items-center justify-center shadow-xs cursor-pointer active:scale-90 transition shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Bottom Summary Strip: Hidden on mobile so catalog gets full viewport height */}
          <div className="hidden lg:grid p-3 bg-white border-t border-[#E7E9ED] grid-cols-2 md:grid-cols-4 gap-2.5 shrink-0">
            {/* Total Items */}
            <div className="flex items-center gap-2.5 p-2 bg-[#F8FAFC] border border-[#E7E9ED] rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 font-medium">Total Items</div>
                <div className="text-sm font-black text-[#17212B] num-tabular leading-tight">
                  {totalItemsCount}
                </div>
              </div>
            </div>

            {/* Total Qty */}
            <div className="flex items-center gap-2.5 p-2 bg-[#F8FAFC] border border-[#E7E9ED] rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 font-medium">Total Qty</div>
                <div className="text-sm font-black text-[#17212B] num-tabular leading-tight">
                  {totalQuantityCount}
                </div>
              </div>
            </div>

            {/* Savings */}
            <div className="flex items-center gap-2.5 p-2 bg-[#F8FAFC] border border-[#E7E9ED] rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Tag className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 font-medium">Savings</div>
                <div className="text-sm font-black text-[#17212B] num-tabular leading-tight">
                  ₹{totalSavings.toFixed(0)}
                </div>
              </div>
            </div>

            {/* Eligible for Free Gift Pill with 3D Gift Box */}
            <div
              onClick={() => setIsGiftModalOpen(true)}
              className="flex items-center gap-2 p-1.5 px-2 bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] border border-[#C9A45A]/40 rounded-xl cursor-pointer hover:border-[#C9A45A] transition shadow-2xs hover:shadow-xs active:scale-98"
              title="Touch to select & claim free gift"
            >
              <img
                src={giftBoxImg}
                alt="Gift Scheme"
                className="w-7 h-7 object-contain drop-shadow-sm shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black text-[#854D0E] truncate leading-tight flex items-center gap-1.5">
                  <span>{claimedGift ? '🎁 Free Gift Claimed!' : 'Eligible for Free Gift!'}</span>
                  {claimedGift && (
                    <span className="text-[9px] bg-emerald-700 text-white font-extrabold px-1.5 py-0.2 rounded">
                      PRICE MINUS
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#A16207] truncate">
                  {claimedGift ? claimedGift.name : eligibleGifts.length > 0 ? eligibleGifts[0].giftName : 'On purchases above ₹2,000'}
                </div>
              </div>
              <ArrowRight className="h-3 w-3 text-[#854D0E] shrink-0" />
            </div>
          </div>
        </div>

        {/* ========================================================
            RIGHT PANEL: CURRENT BILL, CART LIST, ACTIONS & TOTAL
           ======================================================== */}
        <div
          className={`w-full lg:w-[39%] xl:w-[37%] flex flex-col bg-white rounded-2xl border border-[#E7E9ED] shadow-2xs overflow-visible lg:overflow-hidden lg:h-full ${
            mobileTab === 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Cart Header */}
          <div className="p-3.5 border-b border-[#E7E9ED] space-y-2.5 shrink-0 bg-gradient-to-b from-slate-50/70 to-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center p-1 shrink-0">
                  <img src={alanLogoImg} alt="Alan Bill Logo" className="h-full w-auto object-contain" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-[#17212B] tracking-tight leading-tight">
                    Current Bill
                  </h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Structured Cash Invoice
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Return & Exchange in Bill Header */}
                <button
                  type="button"
                  onClick={() => onNavigate?.('returns')}
                  className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl text-xs font-bold text-amber-800 transition cursor-pointer shadow-2xs"
                  title="Exchange or return items"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-amber-700" />
                  <span>Exchange</span>
                </button>

                {/* Hold (F6) Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeCart.length === 0) return
                    holdCurrentBill()
                    toast.info('Bill placed on hold (F6)')
                  }}
                  disabled={activeCart.length === 0}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-white border border-[#E7E9ED] rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-40"
                >
                  <PauseCircle className="h-3.5 w-3.5 text-[#12833C]" />
                  <span>Hold (F6)</span>
                </button>

                {/* Clear Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeCart.length === 0 && !appliedCoupon) return
                    handleRemoveCoupon()
                    setDiscountAuthorizedBy(null)
                    clearCart()
                    toast.info('Cart cleared')
                  }}
                  disabled={activeCart.length === 0 && !appliedCoupon}
                  className="flex items-center gap-1 px-2.5 sm:px-3 py-1 bg-white border border-rose-200 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Invoice No & Quick Action Info */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium">Invoice No:</span>
                <CopyableInvoice invoiceNo={currentInvoiceNo} />
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                <Calendar className="h-3 w-3" />
                <span>{currentDateStr || 'Today'}</span>
              </div>
            </div>

            {/* Direct Customer Details Entry While Billing */}
            {selectedCustomer ? (
              <div className="p-2.5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50/50 border border-emerald-200 flex items-center justify-between text-xs animate-in fade-in">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#12833C] text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    {selectedCustomer.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-900 truncate text-xs">{selectedCustomer.name}</span>
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-1.5 py-0.5 rounded-md shrink-0">
                        🪙 {selectedCustomer.loyaltyPoints || 0} pts
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono flex items-center gap-1">
                      <Phone className="h-3 w-3 text-emerald-700" />
                      <span>{selectedCustomer.phone}</span>
                      {selectedCustomer.totalVisits > 0 && (
                        <span className="text-slate-400 font-sans">• Visit #{selectedCustomer.totalVisits + 1}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsCustomerModalOpen(true)}
                    title="Switch / Search Customer"
                    className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-white rounded-lg transition cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCustomer}
                    title="Reset to Walk-in"
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E7E9ED] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <UserPlus className="h-3.5 w-3.5 text-[#12833C]" />
                    <span>Customer Details</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-medium">Walk-in</span>
                    <button
                      type="button"
                      onClick={() => setIsCustomerModalOpen(true)}
                      className="text-[11px] font-bold text-[#12833C] hover:underline flex items-center gap-0.5 cursor-pointer ml-1"
                    >
                      <Search className="h-3 w-3" />
                      <span>Lookup</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-1.5">
                  {/* Customer Mobile Number */}
                  <div className="col-span-6 relative">
                    <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="tel"
                      value={inlinePhone}
                      onChange={(e) => handlePhoneInputChange(e.target.value)}
                      placeholder="Mobile No..."
                      maxLength={13}
                      className="w-full pl-8 pr-2 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-medium outline-none focus:border-[#12833C] focus:ring-1 focus:ring-[#12833C]/20 transition"
                    />
                  </div>

                  {/* Customer Name */}
                  <div className="col-span-6 relative flex gap-1">
                    <div className="relative flex-1 min-w-0">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={inlineName}
                        onChange={(e) => setInlineName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleInlineCustomerSave()
                          }
                        }}
                        placeholder="Shopper Name..."
                        className="w-full pl-8 pr-2 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:border-[#12833C] focus:ring-1 focus:ring-[#12833C]/20 transition truncate"
                      />
                    </div>
                    {inlinePhone.replace(/\D/g, '').length >= 7 && (
                      <button
                        type="button"
                        onClick={handleInlineCustomerSave}
                        title="Save & Attach Customer"
                        className="px-2.5 py-1.5 bg-[#12833C] text-white rounded-xl text-xs font-bold hover:bg-[#0E6830] transition shrink-0 cursor-pointer shadow-xs flex items-center justify-center"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Subtext notice if phone is entered */}
                {isNewCustomerPrompt && inlinePhone.length >= 10 && (
                  <div className="flex items-center justify-between text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 animate-in fade-in">
                    <span>New shopper detected</span>
                    <button
                      type="button"
                      onClick={handleInlineCustomerSave}
                      className="font-bold underline text-[#12833C] cursor-pointer"
                    >
                      Attach
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Active Claimed Gift Notification Banner */}
            {claimedGift && (
              <div className="mt-1.5 p-2 px-2.5 bg-gradient-to-r from-amber-50 to-[#FEF3C7] border border-[#F5DE9B] rounded-xl flex items-center justify-between text-xs animate-in fade-in">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={giftBoxImg} alt="Gift" className="w-5 h-5 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-[#854D0E] truncate flex items-center gap-1.5">
                      <span>🎁 Claimed: {claimedGift.name}</span>
                      <span className="text-[9px] bg-emerald-700 text-white font-black px-1.5 py-0.2 rounded">
                        -₹{claimedGift.value} OFF
                      </span>
                    </div>
                    <div className="text-[10px] text-amber-800">
                      Free promotional gift added with 100% Price Minus
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeClaimedGift}
                  className="text-slate-400 hover:text-rose-600 transition p-1 cursor-pointer shrink-0"
                  title="Remove claimed gift"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Cart Items Table Header */}
          <div className="px-3.5 py-1.5 bg-[#F8FAFC] border-b border-[#E7E9ED] grid grid-cols-12 text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
            <div className="col-span-5">Item ({totalItemsCount})</div>
            <div className="col-span-3 text-center">Qty</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-2 text-right">Total</div>
          </div>

          {/* Cart Items List: Natural flow on mobile, scrollable on desktop */}
          <div className="overflow-visible lg:overflow-y-auto lg:flex-1 p-3 space-y-2">
            {activeCart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Barcode className="h-12 w-12 text-slate-300 mb-2 stroke-1" />
                <p className="text-xs font-semibold text-slate-600">No items in bill</p>
                <p className="text-[11px] text-slate-400 max-w-[200px] mt-0.5">
                  Scan barcode with USB scanner or tap products to add
                </p>
              </div>
            ) : (
              activeCart.map((item) => {
                const isJustScanned = lastScannedCartKey === item.cartKey
                const isGiftItem = item.product.id.startsWith('gift-')

                return (
                  <div
                    key={item.cartKey}
                    className={`p-2.5 rounded-2xl border transition-all duration-200 grid grid-cols-12 items-center gap-1.5 shadow-2xs ${
                      isGiftItem
                        ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-200'
                        : isJustScanned
                        ? 'bg-emerald-50/80 border-[#12833C] ring-2 ring-[#12833C]/20'
                        : 'bg-white border-[#E7E9ED]'
                    }`}
                  >
                    {/* Item Thumbnail & Description (col-span-5) */}
                    <div className="col-span-5 flex items-center gap-2 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 p-1">
                        {isGiftItem ? (
                          <img src={giftBoxImg} alt="Gift" className="h-6 w-6 object-contain" />
                        ) : (
                          <ProductGarmentVisual product={item.product} className="h-7 w-7" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#17212B] truncate leading-tight flex items-center gap-1">
                          <span>{item.product.name}</span>
                          {isGiftItem && (
                            <span className="text-[9px] bg-emerald-700 text-white font-extrabold px-1 rounded shrink-0">
                              FREE
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono truncate mt-0.5 flex items-center gap-1">
                          {isGiftItem ? (
                            <span className="text-emerald-700 font-semibold font-sans">
                              Price Minus Claimed • Free with Bill
                            </span>
                          ) : (
                            <>
                              <span className="font-black text-slate-900 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-300 tracking-wide">
                                {item.barcodeSnapshot}
                              </span>
                              {item.selectedVariant && <span className="font-bold text-slate-600">• {item.selectedVariant.size}</span>}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Qty Stepper Controls (col-span-3) */}
                    <div className="col-span-3 flex items-center justify-center">
                      {isGiftItem ? (
                        <span className="text-xs font-black font-mono text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-lg border border-amber-200">
                          1 (Gift)
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                          <button
                            type="button"
                            onClick={() => updateCartItemQty(item.cartKey, item.qty - 1)}
                            className="w-5 h-5 rounded-lg bg-white text-slate-700 flex items-center justify-center shadow-2xs hover:bg-slate-50 cursor-pointer transition active:scale-90"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-black font-mono">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartItemQty(item.cartKey, item.qty + 1)}
                            className="w-5 h-5 rounded-lg bg-white text-slate-700 flex items-center justify-center shadow-2xs hover:bg-slate-50 cursor-pointer transition active:scale-90"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Unit Price (col-span-2) */}
                    <div className="col-span-2 text-right text-xs font-semibold text-slate-700 num-tabular">
                      {isGiftItem ? (
                        <span className="line-through text-slate-400">₹{item.unitPrice}</span>
                      ) : (
                        `₹${item.unitPrice}`
                      )}
                    </div>

                    {/* Line Total & Delete Button (col-span-2) */}
                    <div className="col-span-2 flex items-center justify-end gap-1 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-xs font-black text-[#17212B] num-tabular">
                          {isGiftItem ? (
                            <span className="text-emerald-700 font-black">₹0.00</span>
                          ) : (
                            `₹${item.totalPrice.toFixed(0)}`
                          )}
                        </span>
                        {isGiftItem && (
                          <span className="text-[9px] text-emerald-700 font-extrabold">
                            -₹{item.discountAmount}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (isGiftItem) {
                            removeClaimedGift()
                          } else {
                            removeFromCart(item.cartKey)
                          }
                        }}
                        className="text-slate-300 hover:text-rose-600 transition p-0.5 cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Bottom Billing Controls & Financial Summary */}
          <div className="p-3.5 bg-white border-t border-[#E7E9ED] space-y-3 shrink-0 pb-28 lg:pb-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
              {/* 4 Action Buttons: Horizontal on mobile, vertical stack on desktop */}
              <div className="col-span-1 sm:col-span-4 grid grid-cols-4 sm:flex sm:flex-col justify-between gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomDiscountInput(billDiscountPercent)
                    setOwnerSecretInput('')
                    setOwnerAuthError('')
                    setIsDiscountModalOpen(true)
                  }}
                  className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 bg-[#F8FAFC] hover:bg-slate-100 border border-[#E7E9ED] rounded-xl text-[10px] sm:text-[11px] font-bold text-slate-700 transition cursor-pointer"
                >
                  <Percent className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-[#8A652F]" />
                  <span className="truncate">Discount %</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsApplyCouponOpen(true)}
                  disabled={activeCart.length === 0}
                  className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] border border-[#C89B62]/50 rounded-xl text-[10px] sm:text-[11px] font-bold transition cursor-pointer disabled:opacity-40"
                  title="Apply Influencer or Exclusive Coupon"
                >
                  <Ticket className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-[#E8C99B] shrink-0" />
                  <span className="truncate">Apply Coupon</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsGiftModalOpen(true)}
                  className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 bg-[#F8FAFC] hover:bg-slate-100 border border-[#E7E9ED] rounded-xl text-[10px] sm:text-[11px] font-bold text-slate-700 transition cursor-pointer relative"
                  title="Select & claim free promotional gifts"
                >
                  <Gift className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-[#C9A45A]" />
                  <span className="truncate">Gift</span>
                  {claimedGift && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsNotesModalOpen(true)}
                  className="flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 bg-[#F8FAFC] hover:bg-slate-100 border border-[#E7E9ED] rounded-xl text-[10px] sm:text-[11px] font-bold text-slate-700 transition cursor-pointer"
                >
                  <StickyNote className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-slate-500" />
                  <span className="truncate">Notes</span>
                </button>
              </div>

              {/* Financial Breakdown Table: full-width on mobile, col-span-8 on desktop */}
              <div className="col-span-1 sm:col-span-8 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Subtotal</span>
                  <span className="font-mono font-bold text-slate-800">
                    ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-800">
                  <span className="font-medium">
                    Discount {billDiscountPercent > 0 ? `(${billDiscountPercent}%)` : ''}
                  </span>
                  <span className="font-mono font-bold text-[#8A652F]">
                    - ₹{totalSavings.toFixed(2)}
                  </span>
                </div>

                {appliedCoupon && (
                  <div className="p-2 rounded-xl bg-[#FAF6EE] border border-[#C89B62]/60 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#161210] truncate">
                        {appliedCoupon.couponName} ({appliedCoupon.couponCode})
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-rose-600 hover:underline font-bold shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[#5C411C] font-bold">
                      <span>
                        {appliedCoupon.discountPercent}% OFF
                        {appliedCoupon.influencerName ? ` • ${appliedCoupon.influencerName}` : ''}
                      </span>
                      <span className="font-mono">- ₹{couponDiscountAmount.toFixed(2)}</span>
                    </div>
                    {couponValidationError && (
                      <div className="flex items-center gap-1 text-rose-700 font-bold pt-0.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>{couponValidationError}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-between items-center text-slate-500">
                  <span>GST (12%)</span>
                  <span className="font-mono">
                    ₹{taxTotal.toFixed(2)}
                  </span>
                </div>

                {/* Grand Total Warm Buff/Gold Highlight Box */}
                <div className="mt-2 p-2.5 rounded-xl bg-[#FDF3D8] border border-[#F5DE9B] flex items-center justify-between text-[#17212B]">
                  <span className="text-sm font-black tracking-tight">Grand Total</span>
                  <span className="text-xl font-black font-mono tracking-tight text-[#17212B]">
                    ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Big Proceed to Payment (F9) Button */}
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(true)}
              disabled={activeCart.length === 0}
              className="w-full py-3 px-4 bg-emerald-gradient hover:brightness-105 active:scale-[0.99] text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-md shadow-slate-900/20 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CreditCard className="h-4 w-4 text-white" />
              <span>Proceed to Payment (F9)</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Floating Cart Summary Pill (< lg:) */}
      {mobileTab === 'catalog' && activeCart.length > 0 && (
        <div className="lg:hidden fixed bottom-20 inset-x-4 z-30 animate-in slide-in-from-bottom-2 duration-150">
          <button
            type="button"
            onClick={() => setMobileTab('cart')}
            className="w-full py-2.5 px-4 rounded-2xl bg-[#0D1117] text-white flex items-center justify-between shadow-xl border border-[#C9A45A]/40 active:scale-98 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-lg bg-[#C9A45A] text-slate-900 font-extrabold text-xs flex items-center justify-center">
                {totalItemsCount}
              </span>
              <span className="text-xs font-bold text-slate-200">Current Bill</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black font-mono text-[#E5BB59]">₹{grandTotal}</span>
              <ArrowRight className="h-4 w-4 text-[#E5BB59]" />
            </div>
          </button>
        </div>
      )}

      {/* ========================================================
          MODALS: SIZE SELECTOR, PAYMENT, HELD BILLS, CUSTOMER
         ======================================================== */}

      {/* 1. SITUATION B: FAST SIZE PICKER POPUP */}
      {sizeSelectProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#0D1117] text-white flex items-center justify-between border-b border-emerald-950">
              <div>
                <span className="text-[10px] font-bold text-[#C9A45A] uppercase tracking-wider block">
                  Same Barcode Across Sizes
                </span>
                <h3 className="text-base font-black text-white">
                  Select Size for {sizeSelectProduct.name}
                </h3>
              </div>
              <button
                onClick={() => setSizeSelectProduct(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-mono text-slate-700">
                  Barcode: <strong>{sizeSelectProduct.barcode}</strong>
                </span>
                <span className="font-bold text-[#12833C] num-tabular">
                  Price: ₹{sizeSelectProduct.sellingPrice}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Choose Available Size to Deduct Stock:
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(sizeSelectProduct.variants || []).map((variant) => {
                    const isAvailable = variant.currentStock > 0
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => handleSelectSize(variant)}
                        className={`p-3 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center active:scale-95 ${
                          isAvailable
                            ? 'bg-white hover:bg-emerald-50 border-slate-200 hover:border-[#12833C] shadow-2xs'
                            : 'bg-slate-100 border-slate-200 opacity-40 cursor-not-allowed'
                        }`}
                      >
                        <span className="text-base font-black text-slate-900">{variant.size}</span>
                        <span
                          className={`text-[10px] font-bold mt-1 ${
                            isAvailable ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {isAvailable ? `${variant.currentStock} in stock` : 'Out of stock'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSizeSelectProduct(null)}
                className="px-4 py-2 border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. PAYMENT MODAL WITH WHATSAPP RECEIPT */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-lg overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Complete Payment</h3>
                <p className="text-[11px] text-slate-400">
                  Select payment mode & confirm billing
                </p>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Grand Total Display */}
              <div className="p-3 rounded-2xl bg-[#FDF3D8] border border-[#F5DE9B] flex items-center justify-between text-[#17212B]">
                <div>
                  <span className="text-xs text-slate-600 font-medium">Payable Grand Total:</span>
                  <div className="text-2xl font-black font-mono">
                    ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-500">Customer:</span>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedCustomer ? selectedCustomer.name : inlineName || 'Walk-in Shopper'}
                  </div>
                </div>
              </div>

              {/* Customer Details in Payment Modal */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <User className="h-4 w-4 text-[#12833C]" />
                    <span>Customer Details (for Invoice & WhatsApp)</span>
                  </div>
                  {selectedCustomer && (
                    <button
                      type="button"
                      onClick={handleClearCustomer}
                      className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Reset to Walk-in
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="tel"
                        value={selectedCustomer ? selectedCustomer.phone : inlinePhone}
                        onChange={(e) => {
                          if (selectedCustomer) setSelectedCustomer(null)
                          handlePhoneInputChange(e.target.value)
                        }}
                        placeholder="10-digit Mobile..."
                        maxLength={13}
                        className="w-full pl-8 pr-2 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-medium outline-none focus:border-[#12833C]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Customer Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={selectedCustomer ? selectedCustomer.name : inlineName}
                        onChange={(e) => {
                          if (selectedCustomer) setSelectedCustomer(null)
                          setInlineName(e.target.value)
                        }}
                        placeholder="Shopper Name..."
                        className="w-full pl-8 pr-2 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium outline-none focus:border-[#12833C]"
                      />
                    </div>
                  </div>
                </div>

                {selectedCustomer ? (
                  <div className="flex items-center justify-between text-[11px] bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 text-emerald-800">
                    <span className="font-semibold">
                      ✓ Attached: {selectedCustomer.name} • {selectedCustomer.phone}
                    </span>
                    <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                      🪙 {selectedCustomer.loyaltyPoints || 0} pts
                    </span>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 italic">
                    Optional: Entering phone number will automatically create customer record and send WhatsApp receipt.
                  </p>
                )}
              </div>

              {/* Payment Mode Selector (Skipped on Zero-Value ₹0 Invoices) */}
              {grandTotal === 0 ? (
                <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#C89B62] text-center space-y-1 text-xs">
                  <div className="font-extrabold text-[#161210]">Zero-Value Invoice (100% Discount)</div>
                  <p className="text-slate-600">
                    No payment transaction required. Confirm below to finalize invoice <strong>{currentInvoiceNo}</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1.5">
                      Payment Mode
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { mode: 'Cash', icon: Banknote },
                        { mode: 'UPI', icon: Smartphone },
                        { mode: 'Card', icon: CreditCard },
                        { mode: 'Split', icon: Layers },
                      ].map(({ mode, icon: Icon }) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(mode as any)
                            setUpiConfirmedByCashier(false)
                          }}
                          className={`py-2.5 px-2 rounded-2xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition cursor-pointer active:scale-95 ${
                            paymentMethod === mode
                              ? 'bg-[#161210] text-[#E8C99B] border-[#161210] shadow-md'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{mode}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Amount-Specific Merchant UPI Payment QR Box */}
                  {(paymentMethod === 'UPI' || (paymentMethod === 'Split' && splitDetails.upi > 0)) && (
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#C89B62]/60 space-y-3 text-xs">
                      {settings.upiId ? (
                        <>
                          <div className="flex items-center gap-3.5">
                            {upiQrDataUrl ? (
                              <img
                                src={upiQrDataUrl}
                                alt="UPI Payment QR"
                                className="w-28 h-28 rounded-xl bg-white p-1.5 border border-slate-200 shrink-0"
                              />
                            ) : null}
                            <div className="space-y-1 min-w-0">
                              <div className="text-[10px] uppercase tracking-wider font-bold text-[#8A652F]">
                                {settings.merchantUpiName || 'ALAN'} • Ref {currentInvoiceNo}
                              </div>
                              <div className="font-extrabold text-[#161210]">
                                Customer Scan & Pay Amount:
                              </div>
                              <div className="text-lg font-black font-mono text-[#111827]">
                                ₹{(paymentMethod === 'Split' ? splitDetails.upi : grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </div>
                              <div className="text-[11px] font-mono text-slate-600 truncate">
                                UPI ID: {settings.upiId}
                              </div>
                            </div>
                          </div>

                          <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={upiConfirmedByCashier}
                              onChange={(e) => setUpiConfirmedByCashier(e.target.checked)}
                              className="mt-0.5 rounded"
                            />
                            <span className="text-[11px] font-semibold text-slate-800 leading-snug">
                              I have checked our UPI app / soundbox and verified actual receipt of ₹{(paymentMethod === 'Split' ? splitDetails.upi : grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })} before finalizing invoice.
                            </span>
                          </label>
                        </>
                      ) : (
                        <div className="w-full space-y-2">
                          <div className="font-bold text-[#161210]">
                            Configure Merchant UPI ID to display customer payment QR:
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={inlineUpiId}
                              onChange={(e) => setInlineUpiId(e.target.value)}
                              placeholder="e.g. alan@okaxis"
                              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!inlineUpiId.trim()) return
                                updateSettings({ upiId: inlineUpiId.trim() })
                                toast.success('Merchant UPI ID saved')
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#161210] text-[#E8C99B] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className="px-4 py-2 border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  isProcessingPayment ||
                  (grandTotal > 0 && paymentMethod === 'UPI' && Boolean(settings.upiId) && !upiConfirmedByCashier)
                }
                onClick={handleConfirmPayment}
                className="px-6 py-2 bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] rounded-xl text-xs font-black shadow-md cursor-pointer disabled:opacity-45"
              >
                {isProcessingPayment
                  ? 'Finalizing Invoice...'
                  : grandTotal === 0
                  ? 'Finalize Zero-Value Invoice'
                  : 'Confirm Payment & Finalize Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. COMPLETED SALE SUCCESS MODAL (Post-Payment Print & WhatsApp Share) */}
      {completedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-6 bg-gradient-to-br from-[#0D1117] to-[#1A212B] text-white text-center space-y-2 relative">
              <div className="w-14 h-14 rounded-2xl bg-white border-2 border-[#C9A45A] flex items-center justify-center mx-auto p-1.5 shadow-md">
                <img src={alanLogoImg} alt="ALAN Logo" className="h-full w-auto object-contain" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-[#C9A45A]/50 text-[#E5BB59] text-[11px] font-bold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Invoice Finalized</span>
              </div>
              <h3 className="text-xl font-black text-white">Sale Completed</h3>
              <p className="text-xs text-[#E5BB59] font-mono">
                {completedSale.invoiceNo}
              </p>
            </div>

            <div className="p-5 space-y-2.5">
              <div className="flex justify-between text-xs py-1 border-b border-slate-100">
                <span className="text-slate-500">Payable Total:</span>
                <span className="font-mono font-bold text-slate-900">
                  ₹{completedSale.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-xs py-1 border-b border-slate-100">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-bold text-slate-900">{completedSale.paymentMethod}</span>
              </div>
              {completedSale.couponCode && (
                <div className="flex justify-between text-xs py-1 border-b border-slate-100">
                  <span className="text-slate-500">Coupon Applied:</span>
                  <span className="font-mono font-bold text-[#8A652F]">
                    {completedSale.couponCode} (-₹{completedSale.couponDiscount || 0})
                  </span>
                </div>
              )}
              <div className="flex justify-between text-xs py-1 border-b border-slate-100">
                <span className="text-slate-500">Items Sold:</span>
                <span className="font-bold text-slate-900">
                  {completedSale.items.reduce((s, i) => s + i.qty, 0)} units
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onPrintReceipt(completedSale)}
                className="py-2.5 px-2 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => openWhatsAppReceipt(completedSale, completedSale.customerPhone)}
                className="py-2.5 px-2 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={handleStartNewBill}
                className="py-2.5 px-2 bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] rounded-xl text-xs font-black shadow-sm cursor-pointer"
              >
                Next Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. CUSTOMER ATTACH / SEARCH MODAL */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#0D1117] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Attach Customer to Bill</h3>
              <button
                onClick={() => setIsCustomerModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="tel"
                      value={inlinePhone}
                      onChange={(e) => handlePhoneInputChange(e.target.value)}
                      placeholder="e.g. 9840123456"
                      maxLength={13}
                      className="w-full pl-8 pr-2 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-[#12833C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                    Customer Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={inlineName}
                      onChange={(e) => setInlineName(e.target.value)}
                      placeholder="Shopper Name"
                      className="w-full pl-8 pr-2 py-2 border border-slate-300 rounded-xl text-xs font-semibold outline-none focus:border-[#12833C]"
                    />
                  </div>
                </div>
              </div>

              {(inlinePhone.trim().length >= 7 || inlineName.trim()) && !selectedCustomer && (
                <button
                  type="button"
                  onClick={handleInlineCustomerSave}
                  className="w-full py-2 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Save & Attach Customer</span>
                </button>
              )}

              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    {inlinePhone.trim() || inlineName.trim() ? 'Matching Customers' : 'Recent Customers'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {customers.length} registered
                  </span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {customers
                    .filter((c) => {
                      const qPhone = inlinePhone.replace(/\D/g, '')
                      const qName = inlineName.toLowerCase().trim()
                      if (!qPhone && !qName) return true
                      const matchPhone = qPhone ? c.phone.includes(qPhone) : false
                      const matchName = qName ? c.name.toLowerCase().includes(qName) : false
                      return matchPhone || matchName
                    })
                    .slice(0, 15)
                    .map((c) => (
                      <div
                        key={c.id}
                        onClick={() => {
                          setSelectedCustomer(c)
                          setInlinePhone(c.phone)
                          setInlineName(c.name)
                          setIsCustomerModalOpen(false)
                          toast.success(`Attached Customer: ${c.name}`)
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition ${
                          selectedCustomer?.id === c.id
                            ? 'border-[#12833C] bg-emerald-50'
                            : 'border-slate-200 hover:border-[#12833C] hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate flex items-center gap-1.5">
                            <span>{c.name}</span>
                            {selectedCustomer?.id === c.id && (
                              <span className="text-[9px] bg-emerald-700 text-white font-black px-1.5 py-0.2 rounded">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                            <Phone className="h-2.5 w-2.5 text-slate-400" />
                            <span>{c.phone}</span>
                            <span className="text-slate-300">•</span>
                            <span>Visit #{c.totalVisits || 1}</span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[#12833C] bg-emerald-100/80 px-2 py-0.5 rounded-full shrink-0">
                          🪙 {c.loyaltyPoints || 0} pts
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-between">
              <button
                type="button"
                onClick={() => {
                  handleClearCustomer()
                  setIsCustomerModalOpen(false)
                }}
                className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
              >
                Reset to Walk-in
              </button>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="px-4 py-1.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CUSTOM MANUAL DISCOUNT POPUP (1–100% + Owner Auth) */}
      {isDiscountModalOpen && (() => {
        const safePct = Math.min(100, Math.max(0, Number(customDiscountInput || 0)))
        const previewDiscountAmt = Number(((netBeforeBillDiscount * safePct) / 100).toFixed(2))
        const previewPayable = Number(
          Math.max(0, (netBeforeBillDiscount - previewDiscountAmt) + rawTaxTotal * Math.max(0, Math.min(1, (netBeforeBillDiscount - previewDiscountAmt) / Math.max(1, subtotal - itemDiscountTotal)))).toFixed(2)
        )
        const threshold = settings.requireOwnerAuthForDiscountAbove ?? 20
        const needsOwnerAuth =
          safePct > threshold && currentUser?.role !== 'Admin'

        const handleApplyCustomDiscount = async (e: React.FormEvent) => {
          e.preventDefault()
          setOwnerAuthError('')
          if (needsOwnerAuth) {
            if (!ownerSecretInput.trim()) {
              setOwnerAuthError(`Owner PIN/password required for discounts above ${threshold}%.`)
              return
            }
            setVerifyingOwner(true)
            try {
              const authRes = await couponsApi.verifyOwnerDiscount({
                secret: ownerSecretInput,
                discountPercent: safePct,
              })
              if (!authRes?.success) {
                setOwnerAuthError(authRes?.error || 'Owner authorization failed.')
                return
              }
              setDiscountAuthorizedBy(authRes.authorizedBy || 'Owner')
            } catch {
              setOwnerAuthError('Server unavailable for owner authorization.')
              return
            } finally {
              setVerifyingOwner(false)
            }
          } else {
            setDiscountAuthorizedBy(safePct > threshold ? currentUser?.name || 'Admin' : null)
          }

          setBillDiscountPercent(safePct)
          setIsDiscountModalOpen(false)
          toast.info(`Manual discount set to ${safePct}%`)
        }

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
              <div className="p-4 bg-[#161210] text-white flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#E8C99B]">Custom Manual Discount (1–100%)</h3>
                <button
                  type="button"
                  onClick={() => setIsDiscountModalOpen(false)}
                  className="text-slate-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleApplyCustomDiscount} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Enter Discount Percentage (0–100%)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      value={customDiscountInput}
                      onChange={(e) =>
                        setCustomDiscountInput(Math.min(100, Math.max(0, Number(e.target.value || 0))))
                      }
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-xl font-mono text-sm font-bold outline-none focus:border-[#C89B62]"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomDiscountInput(0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Quick shortcuts */}
                <div className="grid grid-cols-6 gap-1.5">
                  {[5, 10, 15, 25, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setCustomDiscountInput(pct)}
                      className={`py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                        safePct === pct
                          ? 'bg-[#161210] text-[#E8C99B] border-[#161210]'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>

                {/* Live Financial Preview */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Original Eligible Amount:</span>
                    <span className="font-mono font-semibold">₹{netBeforeBillDiscount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#8A652F] font-bold">
                    <span>Discount ({safePct}%):</span>
                    <span className="font-mono">- ₹{previewDiscountAmt.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 font-extrabold text-[#111827]">
                    <span>Estimated Final Payable:</span>
                    <span className="font-mono">₹{previewPayable.toFixed(2)}</span>
                  </div>
                </div>

                {needsOwnerAuth && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Owner Authorization Required (&gt;{threshold}%)</span>
                    </div>
                    <input
                      type="password"
                      value={ownerSecretInput}
                      onChange={(e) => setOwnerSecretInput(e.target.value)}
                      placeholder="Enter Admin PIN or Password..."
                      className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg font-mono text-xs outline-none"
                    />
                    {ownerAuthError && (
                      <div className="text-rose-700 font-bold text-[11px]">{ownerAuthError}</div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingOwner}
                  className="w-full py-2.5 rounded-xl bg-[#161210] hover:bg-[#231D19] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50"
                >
                  {verifyingOwner ? 'Verifying Owner...' : safePct === 100 ? 'Apply 100% Zero-Value Discount' : `Apply ${safePct}% Discount`}
                </button>
              </form>
            </div>
          </div>
        )
      })()}

      {/* 6. BILL NOTES POPUP */}
      {isNotesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-sm overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#0D1117] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Bill Notes / Instructions</h3>
              <button
                onClick={() => setIsNotesModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <textarea
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
                placeholder="Enter special alteration notes, customer delivery instructions..."
                rows={3}
                className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-[#12833C]"
              />
              <button
                type="button"
                onClick={() => {
                  setIsNotesModalOpen(false)
                  toast.success('Notes attached to bill')
                }}
                className="w-full py-2 bg-emerald-gradient text-white rounded-xl text-xs font-black shadow-md cursor-pointer"
              >
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. BARCODE LABEL PRINT MODAL (Exact Mockup Match) */}
      {isBarcodePrintModalOpen && (
        <BarcodeLabelPrintModal
          product={barcodePrintProduct}
          onClose={() => {
            setIsBarcodePrintModalOpen(false)
            setBarcodePrintProduct(null)
          }}
        />
      )}

      {/* 8. CLAIM GIFT & VOUCHER MODAL */}
      <ClaimGiftModal
        isOpen={isGiftModalOpen}
        onClose={() => setIsGiftModalOpen(false)}
        onOpenCustomerSelect={() => setIsCustomerModalOpen(true)}
      />

      {/* 9. ALAN APPLY COUPON MODAL */}
      <ApplyCouponModal
        isOpen={isApplyCouponOpen}
        onClose={() => setIsApplyCouponOpen(false)}
        cartItems={activeCart}
        manualDiscountPercent={billDiscountPercent}
        hasGiftOrVoucher={Boolean(claimedGift || voucherDiscountAmount > 0)}
        customerId={selectedCustomer?.id || null}
        customerPhone={selectedCustomer?.phone || inlinePhone || null}
        customerName={selectedCustomer?.name || inlineName || null}
        serverAuthenticated={serverAuthenticated}
        onApplied={(coupon) => {
          setAppliedCoupon(coupon)
          setCouponValidationError(null)
          setCheckoutIdempotencyKey(`cpn-${currentInvoiceNo}-${Date.now()}`)
          toast.success(`Coupon applied successfully: ${coupon.couponCode} (-₹${coupon.discountAmountRupees})`)
        }}
      />
    </div>
  )
}
