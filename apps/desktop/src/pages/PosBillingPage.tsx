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
  Percent,
  StickyNote,
  Heart,
  ScanLine,
  ShoppingBag,
  ShoppingCart,
  User,
  RotateCcw,
  LayoutGrid,
  List,
  Phone,
  UserPlus,
  Ticket,
  Lock,
} from 'lucide-react'
import { usePosStore, Product, ProductVariant, Sale } from '../stores/posStore'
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
    removeClaimedGift,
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
  const [favorites, setFavorites] = useState<Record<string, boolean>>({})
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

  // ALAN Coupon, Custom Discount Auth & UPI Verification State
  const [isApplyCouponOpen, setIsApplyCouponOpen] = useState(false)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponDetails | null>(null)
  const [couponValidationError, setCouponValidationError] = useState<string | null>(null)
  const [couponValidating, setCouponValidating] = useState(false)
  const paymentLock = useRef(false)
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
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const scanCallbackRef = useRef<(code: string) => void>(() => {})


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
    if (mobileTab === 'catalog' && window.matchMedia('(min-width: 1024px)').matches) barcodeInputRef.current?.focus()
  }, [mobileTab])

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
    let cancelled = false
    setUpiQrDataUrl('')
    setUpiConfirmedByCashier(false)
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
      .then((url) => { if (!cancelled) setUpiQrDataUrl(url) })
      .catch(() => { if (!cancelled) setUpiQrDataUrl('') })
    return () => { cancelled = true }
  }, [isPaymentModalOpen, paymentMethod, grandTotal, splitDetails.upi, settings.upiId, settings.merchantUpiName, settings.invoicePrefix])

  // Revalidate applied coupon read-only whenever cart, discount, or customer changes (never consumes coupon)
  useEffect(() => {
    if (!appliedCoupon) { setCouponValidating(false); return }
    let cancelled = false
    setCouponValidating(true)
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

        if (cancelled) return
        if (res?.success && res.coupon) {
          setCouponValidationError(null)
          setAppliedCoupon(res.coupon)
        } else {
          setCouponValidationError(res?.error || 'Coupon is no longer eligible for this bill.')
        }
      } catch {
        if (!cancelled) setCouponValidationError('Coupon validation server unreachable.')
      } finally {
        if (!cancelled) setCouponValidating(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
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
    setCouponValidating(false)
    setCheckoutIdempotencyKey('')
    if (code) toast.info(`Removed coupon ${code}`)
  }

  // Find eligible free gifts based on grand total
  const eligibleGifts = giftSchemes
    .filter((g) => g.active && g.stock > 0 && grandTotal >= g.threshold)
    .sort((a, b) => b.threshold - a.threshold)

  useEffect(() => {
    setAmountTendered(grandTotal)
    setSplitDetails({ cash: grandTotal, upi: 0, card: 0 })
  }, [grandTotal])

  // Barcode Handler (USB Scanner sends Enter key)
  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    processBarcode(barcodeInput.trim())
  }

  const processBarcode = (code: string) => {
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

  scanCallbackRef.current = processBarcode
  useEffect(() => {
    if (!cameraOpen) return
    let stopped = false
    let stream: MediaStream | undefined
    let frame = 0
    type Detector = { detect: (video: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> }
    const DetectorClass = (window as unknown as { BarcodeDetector?: new () => Detector }).BarcodeDetector
    setCameraError('')
    const start = async () => {
      if (!DetectorClass || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera barcode detection is unavailable on this device/browser. Enter the code manually or use a USB scanner.')
        return
      }
      try {
        const detector = new DetectorClass()
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return }
        const video = cameraVideoRef.current
        if (!video) { stream.getTracks().forEach(t => t.stop()); return }
        video.srcObject = stream
        await video.play()
        const scan = async () => {
          if (stopped) return
          try {
            if (video.readyState >= 2) {
              const result = await detector.detect(video)
              if (stopped) return
              if (result[0]?.rawValue) {
                stopped = true
                stream?.getTracks().forEach(t => t.stop())
                setCameraOpen(false)
                scanCallbackRef.current(result[0].rawValue)
                return
              }
            }
          } catch { /* retry next frame while active */ }
          if (!stopped) frame = requestAnimationFrame(() => { void scan() })
        }
        frame = requestAnimationFrame(() => { void scan() })
      } catch {
        stream?.getTracks().forEach(t => t.stop())
        if (!stopped) setCameraError('Camera permission denied or camera unavailable. Use manual barcode entry.')
      }
    }
    void start()
    return () => { stopped = true; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()) }
  }, [cameraOpen])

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

    if (digits.length >= 10) {
      const found = customers.find((c) => c.phone.replace(/\D/g, '') === digits)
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
    if (selectedCustomer) { setIsCustomerModalOpen(false); toast.success('Customer attached: ' + selectedCustomer.name); return }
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
    if (activeCart.length === 0 || paymentLock.current || couponValidating) return

    paymentLock.current = true
    setIsProcessingPayment(true)
    try {
      if (appliedCoupon && couponValidationError) {
        toast.error(couponValidationError)
        return
      }
      if (grandTotal > 0 && paymentMethod === 'Cash' && (!Number.isFinite(amountTendered) || amountTendered < grandTotal)) { toast.error('Cash received must cover the total.'); return }
      if (grandTotal > 0 && paymentMethod === 'Split' && (Object.values(splitDetails).some(v => !Number.isFinite(v) || v < 0) || Math.abs(splitDetails.cash + splitDetails.upi + splitDetails.card - grandTotal) >= 0.005)) { toast.error('Split payment must equal the bill total.'); return }
      if (grandTotal > 0 && (paymentMethod === 'UPI' || (paymentMethod === 'Split' && splitDetails.upi > 0)) && (!settings.upiId || !upiQrDataUrl || !upiConfirmedByCashier)) {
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
          claimedGift: claimedGift?.name || null,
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
          toast.error('Connection interrupted. The invoice may have been saved; retry the same checkout to confirm.')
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
          giftAllocated: claimedGift?.name || undefined,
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
        giftAllocated: claimedGift?.name || undefined,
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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Checkout failed. Verify the invoice before retrying.')
    } finally {
      paymentLock.current = false
      setIsProcessingPayment(false)
    }
  }

  const handleStartNewBill = () => {
    setCompletedSale(null)
    clearCart()
    setMobileTab('catalog')
    setBarcodeInput('')
    setSearchQuery('')
    setPaymentMethod('Cash')
    barcodeInputRef.current?.focus()
  }

  const currentInvoiceNo = `${settings.invoicePrefix}${String(usePosStore.getState().sales.length + 4329).padStart(6, '0')}`

  const money = (amount: number) => Number(amount || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DED5C8] bg-white text-[#3B332C] text-xs sm:text-[13px] font-bold min-h-10 px-3 py-1.5 hover:bg-[#FAF7F2] focus-visible:outline-2 focus-visible:outline-[#C89B62] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer'
  const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#161210] text-[#E8C99B] text-xs sm:text-sm font-bold min-h-11 px-4 py-2 hover:bg-[#2A221D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89B62] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer'
  const field = 'w-full min-w-0 min-h-11 rounded-xl border border-[#DED5C8] bg-[#FAF9F7] px-3 text-sm sm:text-[13px] font-medium text-[#1A1411] placeholder:text-[#8C8177] outline-none focus:border-[#C89B62] focus:bg-white focus:ring-2 focus:ring-[#C89B62]/20 transition'
  const openPayment = () => {
    if (!activeCart.length || couponValidationError || couponValidating) return
    setUpiConfirmedByCashier(false)
    setIsPaymentModalOpen(true)
  }
  const resetBillUI = () => {
    setAppliedCoupon(null); setCouponValidationError(null); setCouponValidating(false); setCheckoutIdempotencyKey('')
    setDiscountAuthorizedBy(null); setBillNotes(''); setUpiConfirmedByCashier(false)
    handleClearCustomer()
  }
  const handleHold = () => {
    if (!activeCart.length) return
    // The existing held-bill store only preserves items and customer.
    if (appliedCoupon || billDiscountPercent || claimedGift || voucherDiscountAmount || billNotes.trim()) {
      toast.error('Remove coupons, discounts, gifts or notes before holding this bill. They are not saved by the held-bill system.')
      return
    }
    if (!selectedCustomer && (inlinePhone.trim() || inlineName.trim())) {
      toast.error('Attach the customer before holding this bill.')
      return
    }
    holdCurrentBill()
    resetBillUI()
    toast.success('Bill placed on hold')
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (cameraOpen || isPaymentModalOpen || completedSale || isHeldBillsModalOpen || isCustomerModalOpen || isDiscountModalOpen || isGiftModalOpen || isNotesModalOpen || isApplyCouponOpen || isBarcodePrintModalOpen || sizeSelectProduct || isProcessingPayment) return
      if (e.key === 'F2') { e.preventDefault(); setMobileTab('catalog'); requestAnimationFrame(() => { barcodeInputRef.current?.focus(); barcodeInputRef.current?.select() }) }
      else if (e.key === 'F6') { e.preventDefault(); handleHold() }
      else if (e.key === 'F9') { e.preventDefault(); openPayment() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  return (
    <div className={'w-full min-w-0 min-h-full lg:h-full flex flex-col gap-3 sm:gap-4 p-3 sm:p-5 bg-[#F6F2EC] lg:overflow-hidden ' + (mobileTab==='catalog' && activeCart.length ? 'pb-40 md:pb-24 lg:pb-4' : 'pb-24 md:pb-4')}>
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1A1411]">POS Billing</h1>
            <span className={'text-[11px] font-bold rounded-full px-2.5 py-0.5 border ' + (serverAuthenticated ? 'bg-white border-[#EAE2D6] text-[#5C411C]' : 'bg-amber-50 border-amber-200 text-amber-900')}>{serverAuthenticated ? 'Live Sync' : 'Local Session'}</span>
          </div>
          <p className="text-xs sm:text-[13px] text-[#6E655D] mt-0.5">{currentDateStr} {currentTimeStr && '· ' + currentTimeStr}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button type="button" className={btn + ' flex-1 sm:flex-none'} onClick={() => setIsHeldBillsModalOpen(true)}><PlayCircle className="size-4 shrink-0 text-[#8A652F]"/>Held ({heldBills.length})</button>
          <button type="button" className={btn + ' flex-1 sm:flex-none'} onClick={() => onNavigate?.('returns')} disabled={!onNavigate}><RotateCcw className="size-4 shrink-0 text-[#6E655D]"/>Returns</button>
          <button type="button" className={btn + ' flex-1 sm:flex-none'} onClick={() => { setBarcodePrintProduct(null); setIsBarcodePrintModalOpen(true) }}><Tag className="size-4 shrink-0 text-[#8A652F]"/>Labels</button>
        </div>
      </header>

      <div className="lg:hidden shrink-0 grid grid-cols-2 p-1 rounded-2xl bg-white border border-[#EAE2D6] shadow-2xs gap-1">
        <button type="button" aria-pressed={mobileTab === 'catalog'} onClick={() => setMobileTab('catalog')} className={'min-h-11 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ' + (mobileTab === 'catalog' ? 'bg-[#161210] text-[#E8C99B]' : 'text-[#6E655D]')}><Barcode className="size-4"/>Products ({filteredProducts.length})</button>
        <button type="button" aria-pressed={mobileTab === 'cart'} onClick={() => setMobileTab('cart')} className={'min-h-11 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ' + (mobileTab === 'cart' ? 'bg-[#161210] text-[#E8C99B]' : 'text-[#6E655D]')}><ShoppingCart className="size-4"/>Current Bill ({totalQuantityCount})</button>
      </div>

      <div className="flex-1 min-h-0 min-w-0 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(355px,415px)] xl:grid-cols-[minmax(0,1.45fr)_minmax(390px,445px)] gap-3.5 sm:gap-4">
        <section className={'min-w-0 rounded-2xl bg-white border border-[#EAE2D6] shadow-xs lg:h-full lg:min-h-0 flex-col lg:flex overflow-hidden ' + (mobileTab === 'catalog' ? 'flex' : 'hidden')}>
          <div className="p-3 sm:p-4 border-b border-[#EAE2D6] bg-[#FAF7F2]/60 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-[#1A1411]">Product Catalog</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#EAE2D6] text-[#6E655D] num-tabular">{filteredProducts.length} items</span>
              </div>
              <span className="hidden xl:inline-flex text-[11px] font-medium text-[#8C8177]">Shortcuts: F2 Scan · F6 Hold · F9 Pay</span>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
              <form onSubmit={handleBarcodeSubmit} className="relative min-w-0 flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8A652F] pointer-events-none"/>
                  <input ref={barcodeInputRef} aria-label="Scan or enter product barcode" type="text" value={barcodeInput} onChange={e => setBarcodeInput(e.target.value)} placeholder="Scan / enter barcode (F2)" autoComplete="off" className={field + ' pl-9 font-mono border-[#C89B62]/70 bg-white'} />
                </div>
                <button type="submit" aria-label="Add barcode" className={primary + ' min-w-11 px-3'} disabled={!barcodeInput.trim()}><Plus className="size-4"/></button>
                <button type="button" aria-label="Scan with camera" title="Scan with camera" onClick={()=>setCameraOpen(true)} className={btn+' min-w-11 min-h-11 px-3'}><ScanLine className="size-4"/></button>
              </form>
              <div className="relative min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8C8177] pointer-events-none"/>
                <input aria-label="Search products" type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search name, SKU or barcode..." className={field + ' pl-9 bg-white'} />
              </div>
            </div>
            {scanFeedback && <div role="status" className={'rounded-xl px-3 py-2 text-xs sm:text-sm font-medium flex items-center gap-2 ' + (scanFeedback.type === 'success' ? 'bg-[#FAF6EE] border border-[#DFC9AA] text-[#6E4E21]' : 'bg-rose-50 border border-rose-200 text-rose-800')}>{scanFeedback.type === 'success' ? <CheckCircle2 className="size-4 shrink-0"/> : <AlertCircle className="size-4 shrink-0"/>}<span className="break-words min-w-0">{scanFeedback.message}</span></div>}
            <div className="flex gap-2 min-w-0 items-center">
              <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5">
                {[{id:'all', name:'All'}, ...categories].map(cat => <button key={cat.id} type="button" aria-pressed={selectedCategory === cat.id} onClick={() => setSelectedCategory(cat.id)} className={'shrink-0 min-h-9 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ' + (selectedCategory === cat.id ? 'bg-[#161210] text-[#E8C99B] border-[#161210]' : 'bg-white border-[#EAE2D6] text-[#6E655D] hover:bg-[#FAF7F2] hover:text-[#1A1411]')}>{cat.name}</button>)}
              </div>
              <div className="shrink-0 flex rounded-xl border border-[#EAE2D6] bg-white p-0.5 gap-0.5">
                <button type="button" aria-label="Grid view" aria-pressed={mobileViewMode === 'grid'} onClick={() => setMobileViewMode('grid')} className={'size-8 rounded-lg flex items-center justify-center transition cursor-pointer ' + (mobileViewMode === 'grid' ? 'bg-[#161210] text-[#E8C99B]' : 'text-[#8C8177] hover:text-[#1A1411]')}><LayoutGrid className="size-4"/></button>
                <button type="button" aria-label="List view" aria-pressed={mobileViewMode === 'list'} onClick={() => setMobileViewMode('list')} className={'size-8 rounded-lg flex items-center justify-center transition cursor-pointer ' + (mobileViewMode === 'list' ? 'bg-[#161210] text-[#E8C99B]' : 'text-[#8C8177] hover:text-[#1A1411]')}><List className="size-4"/></button>
              </div>
            </div>
          </div>
          <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto p-3 sm:p-4">
            {filteredProducts.length === 0 && <div className="p-10 text-center text-[#6E655D]"><ShoppingBag className="mx-auto mb-3 size-9 text-[#C89B62]"/><h3 className="font-bold text-sm text-[#1A1411]">No products found</h3><p className="text-xs mt-1">Try a different search or category.</p><button type="button" className={btn + ' mt-4'} onClick={() => {setSearchQuery('');setSelectedCategory('all')}}>Clear filters</button></div>}
            <div className={mobileViewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5 sm:gap-3' : 'grid grid-cols-1 gap-2'}>
              {filteredProducts.map(product => {
                const out = product.currentStock <= 0
                const low = !out && product.currentStock <= product.minStockThreshold
                const isFav = !!favorites[product.id]
                const list = mobileViewMode === 'list'
                return <article key={product.id} className={'min-w-0 border rounded-2xl bg-white transition hover:border-[#C89B62] hover:shadow-sm ' + (list ? 'flex flex-wrap min-[480px]:flex-nowrap items-center gap-3 p-2.5' : 'flex flex-col p-2.5 gap-2') + (out ? ' opacity-60 border-stone-200' : ' border-[#EAE2D6]')}>
                  <button type="button" disabled={out} aria-label={'Add ' + product.name} onClick={() => handleProductCardClick(product)} className={'relative shrink-0 rounded-xl bg-[#FAF7F2] border border-[#F0E9DF] flex items-center justify-center overflow-hidden cursor-pointer ' + (list ? 'size-16' : 'w-full aspect-[4/3]')}>
                    <ProductGarmentVisual product={product} className={list ? 'size-14' : 'w-full h-full object-contain'}/>
                    {!list && (
                      <span className={'absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold num-tabular border ' + (out ? 'bg-rose-50 text-rose-700 border-rose-200' : low ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-white/95 text-[#3B332C] border-[#EAE2D6]')}>
                        {out ? 'Out' : `${product.currentStock} left`}
                      </span>
                    )}
                  </button>
                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <button type="button" disabled={out} onClick={() => handleProductCardClick(product)} className="block text-left w-full font-bold text-[13px] text-[#1A1411] leading-snug line-clamp-2 hover:underline break-words cursor-pointer">{product.name}</button>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {product.size && <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-stone-100 text-[#6E655D]">{product.size}</span>}
                        <span className="text-[10px] font-mono text-[#8C8177] truncate">{product.barcode}</span>
                      </div>
                    </div>
                    {list && <p className={'text-[11px] mt-1 font-semibold ' + (out ? 'text-rose-700' : low ? 'text-amber-700' : 'text-[#6E655D]')}>{out ? 'Out of stock' : product.currentStock + ' in stock'}</p>}
                  </div>
                  <div className={'flex items-center gap-1.5 ' + (list ? 'w-full justify-between min-[480px]:w-auto shrink-0' : 'pt-2 border-t border-[#F2ECE3] justify-between')}>
                    <div className="text-[15px] font-extrabold text-[#1A1411] tabular-nums">{money(product.sellingPrice)}</div>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label={'Print label for ' + product.name} title="Print barcode label" className="size-8 rounded-lg flex items-center justify-center text-[#6E655D] hover:bg-[#FAF7F2] cursor-pointer" onClick={() => {setBarcodePrintProduct(product);setIsBarcodePrintModalOpen(true)}}><Tag className="size-3.5"/></button>
                      <button type="button" aria-label={'Favorite ' + product.name} aria-pressed={isFav} title="Favorite" onClick={e => toggleFavorite(e, product.id)} className="size-8 rounded-lg flex items-center justify-center hover:bg-[#FAF7F2] cursor-pointer"><Heart className={'size-3.5 ' + (isFav ? 'fill-rose-500 text-rose-500' : 'text-[#8C8177]')}/></button>
                      <button type="button" disabled={out} aria-label={'Add one ' + product.name} onClick={() => handleProductCardClick(product)} className="size-9 shrink-0 rounded-xl bg-[#161210] text-[#E8C99B] flex items-center justify-center hover:bg-[#2A221D] disabled:opacity-40 cursor-pointer transition active:scale-95"><Plus className="size-4"/></button>
                    </div>
                  </div>
                </article>
              })}
            </div>
          </div>
          <footer className="hidden lg:flex flex-wrap gap-3 justify-between items-center shrink-0 px-4 py-2.5 border-t border-[#EAE2D6] bg-[#FAF7F2]/60 text-xs font-medium text-[#6E655D]">
            <span>{totalQuantityCount} units · {totalItemsCount} lines</span><button type="button" onClick={() => setIsGiftModalOpen(true)} className="inline-flex items-center gap-1.5 font-bold text-[#8A652F] hover:underline cursor-pointer"><Gift className="size-3.5"/>{claimedGift ? 'Gift Claimed' : eligibleGifts.length ? 'Gift Offer Available' : 'Gift Offers'}</button>
          </footer>
        </section>

        <section className={'min-w-0 bg-white rounded-2xl border border-[#EAE2D6] shadow-xs lg:h-full lg:min-h-0 flex-col lg:flex overflow-hidden ' + (mobileTab === 'cart' ? 'flex' : 'hidden')}>
          <div className="px-3.5 sm:px-4 py-3 border-b border-[#EAE2D6] bg-[#FAF7F2]/80 shrink-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#1A1411]">Current Bill</h2>
                <div className="text-xs text-[#6E655D] mt-0.5 flex items-center gap-1.5 flex-wrap">Invoice <CopyableInvoice invoiceNo={currentInvoiceNo}/></div>
              </div>
              <div className="flex gap-1.5">
                <button type="button" disabled={!activeCart.length} className={btn + ' min-h-9 px-2.5'} onClick={handleHold}><PauseCircle className="size-3.5 text-[#8A652F]"/>Hold</button>
                <button type="button" disabled={!activeCart.length && !appliedCoupon} onClick={() => { if(!window.confirm('Clear the current bill?')) return; clearCart(); resetBillUI(); toast.info('Bill cleared') }} className={btn + ' min-h-9 px-2.5 text-rose-700 hover:bg-rose-50'}><Trash2 className="size-3.5"/>Clear</button>
              </div>
            </div>
          </div>
          <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
            <div className="p-3 sm:p-3.5 space-y-2.5 border-b border-[#F0E9DF]">
              <div className="flex justify-between items-center gap-2"><h3 className="font-bold text-xs uppercase tracking-wider text-[#6E655D]">Customer</h3><button type="button" onClick={() => setIsCustomerModalOpen(true)} className="font-bold text-xs text-[#8A652F] hover:underline flex items-center gap-1 cursor-pointer"><UserPlus className="size-3.5"/>Find / Add</button></div>
              {selectedCustomer ? <div className="flex gap-2.5 items-center p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E5D3B8]">
                <div className="size-9 rounded-full bg-[#161210] flex items-center justify-center font-bold text-xs text-[#E8C99B] shrink-0">{selectedCustomer.name.slice(0,1).toUpperCase()}</div>
                <div className="flex-1 min-w-0"><div className="font-bold text-xs sm:text-[13px] text-[#1A1411] break-words">{selectedCustomer.name}</div><div className="text-[11px] text-[#6E655D] break-all">{selectedCustomer.phone} · {selectedCustomer.loyaltyPoints || 0} pts</div></div>
                <button type="button" className={btn + ' min-h-8 px-2.5 text-xs shrink-0'} onClick={handleClearCustomer}>Walk-in</button>
              </div> : <div className="space-y-2">
                <div className="flex justify-between items-center"><span className="text-xs text-[#6E655D]">Walk-in customer</span>{(inlinePhone || inlineName) && <button type="button" onClick={handleClearCustomer} className="text-xs font-bold text-[#8A652F] cursor-pointer">Reset</button>}</div>
                <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2">
                  <input type="tel" inputMode="tel" aria-label="Customer mobile number" value={inlinePhone} onChange={e=>handlePhoneInputChange(e.target.value)} placeholder="Mobile number" maxLength={13} className={field + ' min-h-10'}/>
                  <input type="text" aria-label="Customer name" value={inlineName} onChange={e=>setInlineName(e.target.value)} onKeyDown={e=> {if(e.key==='Enter'){e.preventDefault();handleInlineCustomerSave()}}} placeholder="Name (optional)" className={field + ' min-h-10'}/>
                </div>
                {(inlineName.trim() || inlinePhone.replace(/\D/g,'').length >= 7) && <button type="button" className={btn + ' w-full min-h-9'} onClick={handleInlineCustomerSave}><UserPlus className="size-3.5"/>{isNewCustomerPrompt ? 'Add & attach new customer' : 'Attach customer'}</button>}
              </div>}
              {claimedGift && <div className="rounded-xl bg-[#FAF6EE] border border-[#E5D3B8] text-[#6E4E21] px-3 py-2 flex gap-2 items-center text-xs font-semibold"><Gift className="size-4 shrink-0"/><span className="flex-1 min-w-0 break-words">{claimedGift.name} · Free gift</span><button type="button" onClick={removeClaimedGift} aria-label="Remove gift" className="size-7 flex justify-center items-center cursor-pointer"><X className="size-3.5"/></button></div>}
            </div>
            <div className="p-3 sm:p-3.5">
              <div className="flex items-center justify-between mb-2.5"><h3 className="font-bold text-xs uppercase tracking-wider text-[#6E655D]">Line Items</h3><span className="text-[11px] font-bold text-[#6E655D] num-tabular">{totalQuantityCount} units</span></div>
              {activeCart.length === 0 ? <div className="text-center py-8 px-3 rounded-xl border border-dashed border-[#DED5C8] bg-[#FAF7F2]/40 text-[#6E655D]"><ShoppingCart className="size-8 mx-auto mb-2.5 text-[#C89B62]"/><p className="font-bold text-sm text-[#1A1411]">Your bill is empty</p><p className="mt-1 text-xs">Scan a barcode or select a garment from catalog.</p><button type="button" className={btn + ' mt-3 lg:hidden'} onClick={()=>setMobileTab('catalog')}>Browse products</button></div> :
                <div className="space-y-2">
                  {activeCart.map(item => {
                    const gift = item.product.id.startsWith('gift-')
                    return <article key={item.cartKey} className={'rounded-xl border p-2.5 min-w-0 transition ' + (lastScannedCartKey === item.cartKey ? 'border-[#C89B62] bg-[#FAF6EE]' : 'border-[#EAE2D6] bg-white')}>
                      <div className="flex gap-2.5 items-start">
                        <div className="size-10 rounded-lg bg-[#FAF7F2] border border-[#F0E9DF] shrink-0 flex items-center justify-center">{gift ? <img src={giftBoxImg} alt="Gift" className="size-8 object-contain"/> : <ProductGarmentVisual product={item.product} className="size-8"/>}</div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-xs sm:text-[13px] text-[#1A1411] break-words leading-snug">{item.product.name}{item.selectedVariant ? ' · ' + item.selectedVariant.size : ''}</div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#6E655D]">
                            <span className="font-mono truncate">{item.barcodeSnapshot}</span>
                            <span>·</span>
                            <span className="tabular-nums font-medium">{money(item.unitPrice)} each{gift ? ' · Gift' : ''}</span>
                          </div>
                        </div>
                        <button type="button" aria-label={'Remove ' + item.product.name} onClick={() => gift ? removeClaimedGift() : removeFromCart(item.cartKey)} className="size-8 shrink-0 flex items-center justify-center rounded-lg text-[#8C8177] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"><Trash2 className="size-3.5"/></button>
                      </div>
                      <div className="mt-2 pt-2 border-t border-[#F5F0E8] flex justify-between items-center gap-2">
                        {gift ? <span className="text-xs text-[#8A652F] font-bold">1 · Free gift</span> : <div className="inline-flex items-center rounded-lg border border-[#DED5C8] bg-[#FAF7F2]">
                          <button type="button" aria-label="Decrease quantity" onClick={() => updateCartItemQty(item.cartKey,item.qty-1)} className="size-8 sm:size-9 flex items-center justify-center hover:bg-white rounded-l-lg cursor-pointer"><Minus className="size-3.5"/></button>
                          <span className="min-w-8 px-1 text-center text-xs font-extrabold tabular-nums text-[#1A1411]">{item.qty}</span>
                          <button type="button" aria-label="Increase quantity" onClick={() => updateCartItemQty(item.cartKey,item.qty+1)} className="size-8 sm:size-9 flex items-center justify-center hover:bg-white rounded-r-lg cursor-pointer"><Plus className="size-3.5"/></button>
                        </div>}
                        <div className="text-right min-w-0"><div className="text-sm sm:text-[15px] font-extrabold text-[#1A1411] tabular-nums break-words">{money(gift ? 0 : item.totalPrice)}</div>{item.discountAmount > 0 && <div className="text-[11px] font-semibold text-[#8A652F]">Saved {money(item.discountAmount * item.qty)}</div>}</div>
                      </div>
                    </article>
                  })}
                </div>}
            </div>
            <div className="p-3 sm:p-3.5 border-t border-[#EAE2D6] space-y-2.5 bg-[#FAF7F2]/40">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={btn + (billDiscountPercent ? ' border-[#C89B62] bg-[#FAF6EE] text-[#6E4E21]' : '')} onClick={()=>{setCustomDiscountInput(billDiscountPercent);setOwnerSecretInput('');setOwnerAuthError('');setIsDiscountModalOpen(true)}} disabled={!activeCart.length}><Percent className="size-3.5 text-[#8A652F]"/>{billDiscountPercent ? 'Discount '+billDiscountPercent+'%' : 'Discount'}</button>
                <button type="button" className={btn + (appliedCoupon ? ' border-[#C89B62] bg-[#FAF6EE] text-[#6E4E21]' : '')} onClick={()=>setIsApplyCouponOpen(true)} disabled={!activeCart.length}><Ticket className="size-3.5 text-[#8A652F]"/>{appliedCoupon ? 'Change Coupon' : 'Apply Coupon'}</button>
                <button type="button" className={btn} onClick={()=>setIsGiftModalOpen(true)}><Gift className="size-3.5 text-[#8A652F]"/>Gift Offers</button>
                <button type="button" className={btn + (billNotes ? ' border-[#C89B62] bg-[#FAF6EE] text-[#6E4E21]' : '')} onClick={()=>setIsNotesModalOpen(true)}><StickyNote className="size-3.5 text-[#8A652F]"/>{billNotes ? 'Edit Notes' : 'Notes'}</button>
              </div>
              {appliedCoupon && <div className="rounded-xl bg-[#FAF6EE] border border-[#DFC9AA] p-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2"><span className="font-mono font-extrabold text-[#1A1411] break-all">{appliedCoupon.couponCode}</span><button type="button" onClick={handleRemoveCoupon} className="text-rose-700 font-bold hover:underline shrink-0 cursor-pointer">Remove</button></div>
                <div className="text-[#6E655D] break-words">{appliedCoupon.couponName} · {appliedCoupon.discountPercent}% off</div>
                {couponValidating ? <p className="text-[11px] text-[#6E655D]">Checking eligibility…</p> : couponValidationError ? <p role="alert" className="text-rose-700 font-semibold">{couponValidationError}</p> : <p className="font-extrabold text-[#8A652F]">−{money(couponDiscountAmount)}</p>}
              </div>}
              <div className="space-y-1.5 text-xs sm:text-[13px] text-[#6E655D]">
                <div className="flex justify-between gap-2"><span>Subtotal</span><span className="font-semibold tabular-nums text-[#1A1411]">{money(subtotal)}</span></div>
                {itemDiscountTotal > 0 && <div className="flex justify-between gap-2"><span>Item discounts</span><span className="font-semibold text-[#8A652F]">−{money(itemDiscountTotal)}</span></div>}
                {billDiscountAmount > 0 && <div className="flex justify-between gap-2"><span>Manual discount ({billDiscountPercent}%)</span><span className="font-semibold text-[#8A652F]">−{money(billDiscountAmount)}</span></div>}
                {voucherDiscountAmount > 0 && <div className="flex justify-between gap-2"><span>Voucher</span><span className="font-semibold text-[#8A652F]">−{money(voucherDiscountAmount)}</span></div>}
                {couponDiscountAmount > 0 && <div className="flex justify-between gap-2"><span>Coupon discount</span><span className="font-semibold text-[#8A652F]">−{money(couponDiscountAmount)}</span></div>}
                <div className="flex justify-between gap-2"><span>GST</span><span className="font-semibold tabular-nums text-[#1A1411]">{money(taxTotal)}</span></div>
                {settings.roundingEnabled && Math.abs(grandTotal-calculatedTotal)>=0.005 && <div className="flex justify-between gap-2"><span>Rounding</span><span className="tabular-nums">{money(grandTotal-calculatedTotal)}</span></div>}
              </div>
            </div>
          </div>
          <footer className="shrink-0 border-t border-[#EAE2D6] bg-white p-3.5 sm:p-4 space-y-3">
            <div className="flex justify-between items-end gap-2"><div><p className="text-xs font-bold uppercase tracking-wider text-[#6E655D]">Total Payable</p>{totalSavings>0 && <p className="text-xs text-[#8A652F] font-bold mt-0.5">Total savings {money(totalSavings)}</p>}</div><p className="text-2xl sm:text-[28px] font-extrabold text-[#1A1411] tabular-nums break-all leading-none">{money(grandTotal)}</p></div>
            <button type="button" onClick={openPayment} disabled={!activeCart.length || !!couponValidationError || couponValidating || isProcessingPayment} className={primary + ' w-full min-h-12 text-sm sm:text-[15px] justify-between shadow-sm'}><span className="flex items-center gap-2"><CreditCard className="size-4.5"/>Proceed to Payment</span><ArrowRight className="size-4.5"/></button>
          </footer>
        </section>
      </div>

      {mobileTab === 'catalog' && activeCart.length > 0 && <div className="lg:hidden fixed bottom-[88px] md:bottom-4 inset-x-3 sm:inset-x-6 z-30"><button type="button" onClick={()=>setMobileTab('cart')} className="w-full min-h-14 bg-[#161210] text-[#E8C99B] border border-[#C89B62]/40 rounded-2xl px-4 py-3 flex justify-between items-center gap-3 shadow-xl cursor-pointer"><span className="flex items-center gap-2 text-sm font-bold"><ShoppingCart className="size-5"/>{totalQuantityCount} units · View Bill</span><span className="flex items-center gap-2 font-extrabold text-white tabular-nums">{money(grandTotal)}<ArrowRight className="size-4 text-[#E8C99B]"/></span></button></div>}

      {cameraOpen && <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center">
        <section role="dialog" aria-modal="true" aria-label="Camera barcode scanner" className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto">
          <header className="bg-[#24201d] text-white px-4 py-3 flex items-center justify-between"><h2 className="font-semibold">Scan product barcode</h2><button type="button" aria-label="Close camera" onClick={()=>setCameraOpen(false)} className="size-11 flex items-center justify-center"><X className="size-5"/></button></header>
          <div className="p-4 space-y-3">
            <video ref={cameraVideoRef} muted playsInline className={'w-full aspect-[4/3] object-cover rounded-xl bg-[#24201d] '+(cameraError?'hidden':'')}/>
            {cameraError ? <p role="alert" className="text-sm p-3 bg-amber-50 rounded-xl text-amber-900">{cameraError}</p> : <p className="text-sm text-stone-600">Hold the barcode in view until it is detected.</p>}
            <button type="button" className={btn+' w-full'} onClick={()=>{setCameraOpen(false);setMobileTab('catalog');requestAnimationFrame(()=>barcodeInputRef.current?.focus())}}>Enter barcode manually</button>
          </div>
        </section>
      </div>}

      {isHeldBillsModalOpen && <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center" role="presentation">
        <section role="dialog" aria-modal="true" aria-label="Held bills" className="bg-white w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl">
          <header className="sticky top-0 bg-[#24201d] text-white px-4 py-3 flex justify-between items-center"><h2 className="text-lg font-semibold">Held bills</h2><button type="button" className="size-11 flex justify-center items-center" onClick={()=>setIsHeldBillsModalOpen(false)} aria-label="Close held bills"><X className="size-5"/></button></header>
          <div className="p-4 space-y-3">{!heldBills.length && <p className="text-center py-8 text-stone-500">No bills on hold.</p>}
            {heldBills.map(bill=><article key={bill.id} className="rounded-xl border border-[#e7e1d9] p-4"><h3 className="font-semibold break-words">{bill.name}</h3><p className="text-sm text-stone-500 mt-1">{bill.time} · {bill.cart.reduce((n,i)=>n+i.qty,0)} units</p><div className="grid grid-cols-2 gap-2 mt-3"><button type="button" className={primary} disabled={activeCart.length>0} onClick={()=>{if(activeCart.length)return;resetBillUI();resumeHeldBill(bill.id);setIsHeldBillsModalOpen(false);setMobileTab('cart')}}><PlayCircle className="size-4"/>Resume</button><button type="button" className={btn} onClick={()=>{if(window.confirm('Delete this held bill?'))deleteHeldBill(bill.id)}}><Trash2 className="size-4"/>Delete</button></div>{activeCart.length>0&&<p className="text-xs mt-2 text-stone-500">Hold or complete your current bill before resuming.</p>}</article>)}
          </div>
        </section>
      </div>}
      {/* 1. SITUATION B: FAST SIZE PICKER POPUP */}
      {sizeSelectProduct && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Billing details" className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col">
            <div className="sticky top-0 z-10 p-4 bg-[#161210] text-white flex items-center justify-between gap-2 shrink-0 border-b border-[#2C231D]">
              <div>
                <span className="text-[11px] font-bold text-[#E8C99B] uppercase tracking-widest block">
                  Shared Barcode · Size Variant
                </span>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  Select Size for {sizeSelectProduct.name}
                </h3>
              </div>
              <button
                onClick={() => setSizeSelectProduct(null)}
                className="text-white hover:bg-white/10 min-h-11 min-w-11 flex items-center justify-center rounded-lg cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-mono text-slate-700">
                  Barcode: <strong>{sizeSelectProduct.barcode}</strong>
                </span>
                <span className="font-bold text-[#805c33] num-tabular">
                  Price: ₹{sizeSelectProduct.sellingPrice}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 block">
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
                            ? 'bg-white hover:bg-[#f7f2e9] border-slate-200 hover:border-[#a57a48] shadow-2xs'
                            : 'bg-slate-100 border-slate-200 opacity-40 cursor-not-allowed'
                        }`}
                      >
                        <span className="text-base font-bold text-slate-900">{variant.size}</span>
                        <span
                          className={`text-sm font-semibold mt-1 ${
                            isAvailable ? 'text-[#805c33]' : 'text-rose-600'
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

      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <section role="dialog" aria-modal="true" aria-label="Complete payment" className="w-full max-w-lg max-h-[94dvh] overflow-hidden flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl">
            <header className="shrink-0 bg-[#24201d] text-white px-4 py-3 flex gap-3 items-center justify-between">
              <div><h2 className="text-lg font-semibold">Complete payment</h2><p className="text-xs text-[#e4c9a5] mt-1">{currentInvoiceNo}</p></div>
              <button type="button" disabled={isProcessingPayment} onClick={()=>setIsPaymentModalOpen(false)} aria-label="Close payment" className="size-11 flex items-center justify-center rounded-xl hover:bg-white/10"><X className="size-5"/></button>
            </header>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              <fieldset disabled={isProcessingPayment} className="min-w-0 space-y-4">
              <div className="rounded-2xl bg-[#f4ede4] p-4">
                <p className="text-sm text-[#79552c]">Amount payable</p><p className="text-3xl font-bold text-[#24201d] tabular-nums mt-1 break-words">{money(grandTotal)}</p>
                <p className="text-sm text-stone-600 mt-2 break-words">{selectedCustomer?.name || inlineName || 'Walk-in customer'} · {totalQuantityCount} units</p>
              </div>
              <details className="rounded-xl border border-[#e7e1d9] p-3">
                <summary className="font-semibold text-sm cursor-pointer py-2">Customer details</summary>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  <label className="text-sm font-medium">Mobile<input type="tel" inputMode="tel" maxLength={13} value={selectedCustomer?.phone || inlinePhone} onChange={e=>handlePhoneInputChange(e.target.value)} placeholder="Mobile number" className={field+' mt-1'} /></label>
                  <label className="text-sm font-medium">Name<input type="text" value={selectedCustomer?.name || inlineName} onChange={e=>{if(selectedCustomer){setInlinePhone(selectedCustomer.phone);setSelectedCustomer(null)};setInlineName(e.target.value)}} placeholder="Customer name" className={field+' mt-1'} /></label>
                  <button type="button" onClick={handleClearCustomer} className={btn}>Use walk-in</button>
                  {(inlineName.trim() || inlinePhone.replace(/\D/g,'').length>=7 || selectedCustomer) && <button type="button" onClick={handleInlineCustomerSave} className={btn}>Attach customer</button>}
                </div>
              </details>
              {grandTotal === 0 ? <div className="rounded-xl bg-[#f8efe3] p-4 text-sm font-medium text-[#79552c]">No payment is required. Finalize the zero-value invoice below.</div> : <>
                <div><h3 className="text-sm font-semibold mb-2">Payment method</h3><div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([{ mode:'Cash', icon:Banknote },{ mode:'UPI',icon:Smartphone },{ mode:'Card',icon:CreditCard },{ mode:'Split',icon:Layers }] as const).map(({mode,icon:Icon})=><button key={mode} type="button" disabled={isProcessingPayment} aria-pressed={paymentMethod===mode} onClick={()=>{setPaymentMethod(mode);setUpiConfirmedByCashier(false)}} className={'min-h-[64px] rounded-xl border font-semibold text-sm flex flex-col items-center justify-center gap-1.5 '+(paymentMethod===mode?'bg-[#24201d] text-white border-[#24201d]':'bg-white border-[#ded8cf] text-stone-700')}><Icon className="size-5"/>{mode}</button>)}
                </div></div>
                {paymentMethod === 'Cash' && <div className="rounded-xl border border-[#e7e1d9] p-3 space-y-3">
                  <label className="block text-sm font-medium">Cash received (₹)<input type="number" min={0} step="0.01" inputMode="decimal" value={amountTendered} onChange={e=>setAmountTendered(Number(e.target.value))} className={field+' mt-1 font-semibold tabular-nums'} /></label>
                  <div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={()=>setAmountTendered(grandTotal)}>Exact amount</button>{[100,200,500,1000,2000].filter(n=>n>=grandTotal).slice(0,3).map(n=><button type="button" key={n} className={btn} onClick={()=>setAmountTendered(n)}>₹{n}</button>)}</div>
                  <div className="flex justify-between text-sm font-semibold"><span>{amountTendered<grandTotal?'Amount short':'Change to return'}</span><span className={amountTendered<grandTotal?'text-rose-700':'text-[#805c33]'}>{money(Math.abs(amountTendered-grandTotal))}</span></div>
                </div>}
                {paymentMethod==='Split'&& <div className="rounded-xl border border-[#e7e1d9] p-3 space-y-3">
                  <h3 className="font-semibold text-sm">Split the bill amount</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">{(['cash','upi','card'] as const).map(key=><label key={key} className="text-sm font-medium capitalize min-w-0">{key}<input type="number" min={0} step="0.01" inputMode="decimal" value={splitDetails[key]} onChange={e=>setSplitDetails(prev=>({...prev,[key]:Math.max(0,Number(e.target.value))}))} className={field+' mt-1 tabular-nums'}/></label>)}</div>
                  <div className="flex justify-between gap-2 font-medium text-sm"><span>Remaining</span><span>{money(grandTotal-splitDetails.cash-splitDetails.upi-splitDetails.card)}</span></div>
                </div>}
                {paymentMethod==='Card' && <p className="text-sm text-stone-600 rounded-xl bg-stone-50 p-3">Complete the card payment on your terminal before confirming this invoice.</p>}
                {(paymentMethod==='UPI'||(paymentMethod==='Split'&&splitDetails.upi>0)) && <div className="rounded-2xl bg-[#faf5ec] border border-[#dfc9aa] p-4 space-y-3">
                  {settings.upiId ? <>
                    <div className="text-center"><p className="font-semibold text-sm">{settings.merchantUpiName||'ALAN'}</p><p className="text-xl font-bold mt-1">{money(paymentMethod==='Split'?splitDetails.upi:grandTotal)}</p><p className="text-xs mt-1 font-mono text-stone-600 break-all">{settings.upiId}</p></div>
                    {upiQrDataUrl ? <img src={upiQrDataUrl} alt="Scan to pay exact amount" className="mx-auto w-44 max-w-full h-auto rounded-xl bg-white p-2"/> : <p className="text-sm text-center text-stone-600">Generating payment QR…</p>}
                    <label className="flex items-start gap-3 rounded-xl bg-white border border-[#e7e1d9] p-3 text-sm cursor-pointer"><input type="checkbox" checked={upiConfirmedByCashier} disabled={!upiQrDataUrl||isProcessingPayment} onChange={e=>setUpiConfirmedByCashier(e.target.checked)} className="size-5 shrink-0 mt-0.5 accent-[#805c33]"/><span>I verified receipt of the exact amount in the merchant UPI app or soundbox.</span></label>
                  </> : <div className="space-y-2"><p className="text-sm font-semibold">Merchant UPI ID is not configured.</p>{currentUser?.role==='Admin' ? <div className="flex gap-2"><input value={inlineUpiId} onChange={e=>setInlineUpiId(e.target.value)} placeholder="Merchant UPI ID" aria-label="Merchant UPI ID" className={field+' flex-1'}/><button type="button" className={btn} onClick={()=>{const id=inlineUpiId.trim();if(!/^[^\s@]+@[^\s@]+$/.test(id)){toast.error('Enter a valid UPI ID');return}updateSettings({upiId:id});toast.success('Merchant UPI ID saved')}}>Save</button></div> : <p className="text-sm text-stone-600">Ask the owner to configure UPI in Settings.</p>}</div>}
                </div>}
              </>}
              {(couponValidationError || couponValidating) && <p role="status" className="text-sm text-rose-800 bg-rose-50 rounded-xl p-3">{couponValidationError || 'Checking coupon eligibility…'}</p>}
              </fieldset>
            </div>
            <footer className="shrink-0 border-t border-[#e7e1d9] p-4 bg-white flex flex-col sm:flex-row gap-2">
              <button type="button" disabled={isProcessingPayment} className={btn} onClick={()=>setIsPaymentModalOpen(false)}>Cancel</button>
              <button type="button" className={primary+' flex-1'} onClick={handleConfirmPayment}
                disabled={isProcessingPayment || couponValidating || !!couponValidationError || (grandTotal>0 && ((paymentMethod==='Cash' && amountTendered<grandTotal) || (paymentMethod==='Split'&&Math.abs(splitDetails.cash+splitDetails.upi+splitDetails.card-grandTotal)>=0.005) || ((paymentMethod==='UPI'||(paymentMethod==='Split'&&splitDetails.upi>0))&&(!upiQrDataUrl||!upiConfirmedByCashier))))}>
                {isProcessingPayment?'Finalizing…':grandTotal===0?'Finalize invoice':'Confirm payment · '+money(grandTotal)}
              </button>
            </footer>
          </section>
        </div>
      )}
      {/* 3. COMPLETED SALE SUCCESS MODAL (Post-Payment Print & WhatsApp Share) */}
      {completedSale && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Billing details" className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col">
            <div className="p-6 bg-gradient-to-br from-[#0D1117] to-[#1A212B] text-white text-center space-y-2 relative">
              <div className="w-14 h-14 rounded-2xl bg-white border-2 border-[#C9A45A] flex items-center justify-center mx-auto p-1.5 shadow-md">
                <img src={alanLogoImg} alt="ALAN Logo" className="h-full w-auto object-contain" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-[#C9A45A]/50 text-[#E5BB59] text-sm font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Invoice Finalized</span>
              </div>
              <h3 className="text-xl font-bold text-white">Sale Completed</h3>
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

            <div className="p-4 bg-[#FAF7F2] border-t border-[#EAE2D6] grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  const saleToPrint = completedSale
                  handleStartNewBill()
                  onPrintReceipt(saleToPrint)
                }}
                className="min-h-11 py-2.5 px-2 bg-white border border-[#DED5C8] hover:bg-stone-50 rounded-xl text-sm font-bold text-[#1A1411] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4 text-[#8A652F]" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => openWhatsAppReceipt(completedSale, completedSale.customerPhone)}
                className="min-h-11 py-2.5 px-2 bg-white border border-[#DED5C8] hover:bg-stone-50 rounded-xl text-sm font-bold text-[#1A1411] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="h-4 w-4 text-emerald-700" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={handleStartNewBill}
                className="col-span-2 sm:col-span-1 min-h-11 py-2.5 px-2 bg-[#161210] hover:bg-[#2A221D] text-[#E8C99B] rounded-xl text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
              >
                Next Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. CUSTOMER ATTACH / SEARCH MODAL */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Billing details" className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col">
            <div className="sticky top-0 z-10 p-4 bg-[#161210] text-white flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white">Attach Customer to Bill</h3>
              <button
                onClick={() => setIsCustomerModalOpen(false)}
                className="text-white hover:bg-white/10 min-h-11 min-w-11 flex items-center justify-center rounded-lg cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
                <div>
                  <label className="text-sm font-semibold text-slate-500 uppercase block mb-1">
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
                      className="w-full min-w-0 min-h-12 pl-8 pr-2 py-2.5 border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none focus:border-[#a57a48]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold text-slate-500 uppercase block mb-1">
                    Customer Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={inlineName}
                      onChange={(e) => setInlineName(e.target.value)}
                      placeholder="Shopper Name"
                      className="w-full min-w-0 min-h-12 pl-8 pr-2 py-2.5 border border-slate-300 rounded-xl text-xs font-semibold outline-none focus:border-[#a57a48]"
                    />
                  </div>
                </div>
              </div>

              {(inlinePhone.trim().length >= 7 || inlineName.trim() || selectedCustomer) && (
                <button
                  type="button"
                  onClick={handleInlineCustomerSave}
                  className="w-full min-h-12 py-2 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{selectedCustomer ? "Use selected customer" : "Save & attach customer"}</span>
                </button>
              )}

              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
                    {inlinePhone.trim() || inlineName.trim() ? 'Matching Customers' : 'Recent Customers'}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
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
                            ? 'border-[#b9966d] bg-[#f7f2e9]'
                            : 'border-slate-200 hover:border-[#a57a48] hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate flex items-center gap-1.5">
                            <span>{c.name}</span>
                            {selectedCustomer?.id === c.id && (
                              <span className="text-[9px] bg-[#805c33] text-white font-bold px-1.5 py-0.2 rounded">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                            <Phone className="h-2.5 w-2.5 text-slate-400" />
                            <span>{c.phone}</span>
                            <span className="text-slate-300">•</span>
                            <span>Visit #{c.totalVisits || 1}</span>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-[#805c33] bg-[#f7f2e9] px-2 py-0.5 rounded-full shrink-0">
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
                className="px-3 py-1.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
              >
                Reset to Walk-in
              </button>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="px-4 py-1.5 border border-slate-300 rounded-xl text-sm font-semibold text-slate-700 cursor-pointer"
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
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
            <div role="dialog" aria-modal="true" aria-label="Billing details" className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col">
              <div className="sticky top-0 z-10 p-4 bg-[#161210] text-white flex items-center justify-between gap-2 shrink-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white">Custom Manual Discount (1–100%)</h3>
                <button
                  type="button"
                  onClick={() => setIsDiscountModalOpen(false)}
                  className="text-white hover:bg-white/10 min-h-11 min-w-11 flex items-center justify-center rounded-lg cursor-pointer shrink-0"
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
                      className="flex-1 min-w-0 min-h-12 px-3 py-2 border border-slate-300 rounded-xl font-mono text-sm font-bold outline-none focus:border-[#C89B62]"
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
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[5, 10, 15, 25, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setCustomDiscountInput(pct)}
                      className={`py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                        safePct === pct
                          ? 'bg-[#24201d] text-white border-[#161210]'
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
                      className="w-full min-h-12 px-3 py-2 bg-white border border-amber-300 rounded-lg font-mono text-xs outline-none"
                    />
                    {ownerAuthError && (
                      <div className="text-rose-700 font-bold text-xs">{ownerAuthError}</div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingOwner}
                  className="w-full min-h-11 py-2.5 rounded-xl bg-[#161210] hover:bg-[#2A221D] text-[#E8C99B] font-bold cursor-pointer disabled:opacity-50"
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
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div role="dialog" aria-modal="true" aria-label="Billing details" className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 w-full max-w-sm max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col">
            <div className="sticky top-0 z-10 p-4 bg-[#161210] text-white flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white">Bill Notes / Instructions</h3>
              <button
                onClick={() => setIsNotesModalOpen(false)}
                className="text-white hover:bg-white/10 min-h-11 min-w-11 flex items-center justify-center rounded-lg cursor-pointer shrink-0"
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
                className="w-full min-h-24 p-3 border border-slate-300 rounded-xl text-xs outline-none focus:border-[#a57a48]"
              />
              <button
                type="button"
                onClick={() => {
                  setIsNotesModalOpen(false)
                  toast.success('Notes attached to bill')
                }}
                className="w-full min-h-11 py-2 bg-[#161210] hover:bg-[#2A221D] text-[#E8C99B] rounded-xl text-xs font-bold shadow-xs cursor-pointer"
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

