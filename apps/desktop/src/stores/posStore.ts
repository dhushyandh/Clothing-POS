import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dbService } from '../services/db/dbService'

export interface ProductVariant {
  id: string
  size: string
  color?: string
  barcode?: string // Optional variant barcode if Mode C is used
  currentStock: number
  sku?: string
}

export interface BarcodeHistoryRecord {
  oldBarcode: string
  newBarcode: string
  changedAt: string
  changedBy: string
}

export interface Product {
  id: string
  name: string
  sku: string
  barcode: string // Primary shared barcode for all bulk stock
  barcodeMode: 'shared' | 'variant' // Default: 'shared'
  hasSeparateSizeStock: boolean // Situation B: same barcode, separate size inventory
  variants?: ProductVariant[]
  categoryId: string
  categoryName: string
  purchasePrice: number
  sellingPrice: number
  gstPercent: number
  currentStock: number // Total available stock
  minStockThreshold: number
  size: string
  color: string
  status: 'active' | 'inactive'
  barcodeHistory?: BarcodeHistoryRecord[]
  imageUrl?: string
}

export interface Category {
  id: string
  name: string
  code: string
  defaultGstPercent: number
  description: string
  status: 'active' | 'inactive'
}

export interface Customer {
  id: string
  name: string
  phone: string
  email?: string
  address?: string
  totalSpent: number
  totalVisits: number
  lastVisit: string
  loyaltyPoints: number
}

export interface Vendor {
  id: string
  name: string
  phone: string
  email?: string
  gstin: string
  address: string
  outstandingBalance: number
  totalPurchases: number
}

export interface PurchaseItem {
  productId: string
  productName: string
  sku?: string
  barcode?: string
  variantId?: string
  variantSize?: string
  qty: number
  purchasePrice: number
  gstPercent: number
  total: number
}

export interface PurchaseInward {
  id: string
  invoiceNo: string
  vendorId: string
  vendorName: string
  vendorGstin?: string
  vendorPhone?: string
  date: string
  items: PurchaseItem[]
  subtotal: number
  tax: number
  grandTotal: number
  paidAmount: number
  balanceDue: number
  status: 'Paid' | 'Partial' | 'Unpaid'
  paymentMethod?: string
  notes?: string
}

export interface StockMovement {
  id: string
  productId: string
  productName: string
  variantSize?: string
  type: 'INWARD' | 'SALE' | 'RETURN' | 'ADJUSTMENT' | 'ADJUSTMENT_SUB' | 'ADJUSTMENT_ADD' | 'EXCHANGE'
  quantity: number
  previousStock: number
  newStock: number
  reference: string
  reason: string
  timestamp: string
  staffName: string
}

export interface CartItem {
  cartKey: string // Unique key: ${product.id}_${variantSize || 'main'}
  product: Product
  selectedVariant?: ProductVariant
  barcodeSnapshot: string
  qty: number
  discountPercent: number
  discountAmount: number
  unitPrice: number
  totalPrice: number
}

export interface SaleItem {
  productId: string
  productName: string
  variantId?: string
  variantSize?: string
  color?: string
  sku: string
  barcode: string // Preserves original barcode snapshot
  price: number
  qty: number
  discount: number
  gstPercent: number
  total: number
}

export interface Sale {
  id: string
  invoiceNo: string
  billingMode?: 'GST' | 'Estimate'
  date: string
  customerId?: string
  customerName: string
  customerPhone?: string
  items: SaleItem[]
  subtotal: number
  itemDiscountTotal: number
  billDiscount: number
  taxTotal: number
  grandTotal: number
  paymentMethod: 'Cash' | 'UPI' | 'Card' | 'Split' | 'Zero-Value Invoice'
  splitDetails?: { cash: number; upi: number; card: number }
  cashierName: string
  giftItemAllocated?: string
  notes?: string
  status: 'Completed' | 'Returned' | 'Partially Returned' | 'Cancelled' | 'Converted'
  isPaid?: boolean
  paidAt?: string
  customerVisitsCount?: number
  customerLoyaltyPoints?: number
  claimedGift?: string
  totalSavings?: number
  couponDiscount?: number
  couponCode?: string
  couponId?: string
  couponName?: string
  influencerId?: string
  influencerName?: string
  manualDiscountPercent?: number
  discountAuthorizedBy?: string
  returnStatus?: 'None' | 'Partially Returned' | 'Fully Returned'
}

export interface ReturnRecord {
  id: string
  returnNo: string
  originalInvoiceNo: string
  date: string
  customerName: string
  customerPhone?: string
  returnedItems: Array<{
    productId: string
    productName: string
    variantSize?: string
    color?: string
    sku?: string
    barcode?: string
    qty: number
    refundRate: number
    totalRefund: number
    condition: 'Available' | 'Damaged' | 'Hold' | 'Resellable'
  }>
  totalRefund: number
  action: 'Cash Refund' | 'Store Credit' | 'Exchange Adjustment' | 'Vendor Debit Note' | 'Original Payment' | 'UPI Refund' | string
  reason: string
  cashierName: string
  notes?: string
}

export interface ExchangeRecord {
  id: string
  exchangeNo: string
  originalInvoiceNo: string
  date: string
  customerName: string
  customerPhone?: string
  returnedItem: {
    productId: string
    productName: string
    variantSize?: string
    color?: string
    sku?: string
    barcode?: string
    qty: number
    unitPrice: number
    amount: number
    condition: 'Available' | 'Damaged' | 'Hold'
    reason: string
  }
  replacementItem: {
    productId: string
    productName: string
    variantSize?: string
    color?: string
    sku?: string
    barcode?: string
    qty: number
    unitPrice: number
    amount: number
  }
  priceDifference: number // Positive: To Collect; Negative: Refund Due; 0: Even
  paymentMethod: string // 'Cash' | 'UPI' | 'Card' | 'Store Credit' | 'None'
  cashierName: string
  notes?: string
  status: 'Completed'
}

export interface GiftScheme {
  id: string
  threshold: number
  giftName: string
  stock: number
  active: boolean
  giftValue?: number
  description?: string
}

export interface StaffMember {
  id: string
  name: string
  username?: string
  role: 'Admin' | 'Cashier 1' | 'Cashier 2' | 'admin' | 'cashier'
  title?: string
  phone: string
  email: string
  status: 'Active' | 'Inactive'
  lastSignIn?: string
  todayCheckedIn: boolean
  checkInTime?: string
  checkOutTime?: string
  todaySales: number
  todayBills: number
}

export interface StoreSettings {
  storeName: string
  storeAddress: string
  storePhone: string
  gstin: string
  upiId?: string
  merchantUpiName?: string
  requireOwnerAuthForDiscountAbove?: number
  invoicePrefix: string
  defaultGst: number
  receiptFooter: string
  printerWidth: 58 | 80
  roundingEnabled: boolean
  // USB Thermal Receipt Printer Settings
  receiptPrinterName?: string
  autoPrintReceipt?: boolean
  // Barcode Label Printer Settings
  labelPrinterName?: string
  labelRollType?: string
  brandNameOnLabels?: string
  labelWidthMm?: number
  labelHeightMm?: number
  labelsPerRow?: number
  gapBetweenLabelsMm?: number
  gapBetweenRowsMm?: number
  edgeMarginMm?: number
}

interface PosState {
  // Master state
  products: Product[]
  categories: Category[]
  customers: Customer[]
  vendors: Vendor[]
  purchases: PurchaseInward[]
  sales: Sale[]
  returns: ReturnRecord[]
  exchanges: ExchangeRecord[]
  giftSchemes: GiftScheme[]
  stockMovements: StockMovement[]
  staff: StaffMember[]
  settings: StoreSettings

  // POS Billing active state
  activeCart: CartItem[]
  heldBills: Array<{ id: string; name: string; time: string; cart: CartItem[]; customer?: Customer }>
  selectedCustomer: Customer | null
  billDiscountPercent: number
  currentCashier: StaffMember
  claimedGift: { id: string; name: string; value: number } | null
  voucherDiscountAmount: number
  claimGift: (gift: { id: string; name: string; value: number }) => void
  removeClaimedGift: () => void
  claimVoucherDiscount: (amount: number) => void
  clearVoucherDiscount: () => void

  // Product & Barcode Management
  addProduct: (product: Omit<Product, 'id'>) => Product
  updateProduct: (id: string, updates: Partial<Product>) => void
  updateProductBarcode: (id: string, newBarcode: string, staffName: string) => { success: boolean; error?: string }
  updateProductSellingPrice: (id: string, newPrice: number) => void
  deleteProduct: (id: string) => void

  // Barcode Lookup Resolver
  resolveBarcodeScan: (barcodeInput: string) => {
    product?: Product
    matchedVariant?: ProductVariant
    requiresVariantSelection: boolean
    error?: string
  }

  // Categories CRUD
  addCategory: (category: Omit<Category, 'id'>) => void
  updateCategory: (id: string, updates: Partial<Category>) => void
  deleteCategory: (id: string) => void

  // Customers CRUD
  addCustomer: (customer: Omit<Customer, 'id' | 'totalSpent' | 'totalVisits' | 'lastVisit' | 'loyaltyPoints'>) => Customer
  updateCustomer: (id: string, updates: Partial<Customer>) => void
  deleteCustomer: (id: string) => void

  // Vendors CRUD
  addVendor: (vendor: Omit<Vendor, 'id' | 'outstandingBalance' | 'totalPurchases'>) => void
  updateVendor: (id: string, updates: Partial<Vendor>) => void
  deleteVendor: (id: string) => void
  recordVendorPayment: (vendorId: string, amount: number) => void

  // Inventory & Stock actions
  adjustStock: (productId: string, deltaQty: number, reason: string, staffName: string, variantSize?: string) => void

  // Purchase Inward actions
  createPurchaseInward: (purchase: Omit<PurchaseInward, 'id' | 'invoiceNo' | 'items'> & { items?: PurchaseItem[]; invoiceNo?: string }) => PurchaseInward
  recordPurchasePayment: (purchaseId: string, amount: number) => void

  // Billing Actions
  addToCart: (product: Product, qty?: number, variant?: ProductVariant) => { success: boolean; error?: string }
  removeFromCart: (cartKey: string) => void
  updateCartItemQty: (cartKey: string, qty: number) => void
  updateCartItemDiscount: (cartKey: string, discountPercent: number) => void
  setBillDiscountPercent: (percent: number) => void
  setSelectedCustomer: (customer: Customer | null) => void
  clearCart: () => void
  holdCurrentBill: (customerName?: string) => void
  resumeHeldBill: (heldBillId: string) => void
  deleteHeldBill: (heldBillId: string) => void
  completeCheckout: (payment: {
    method: 'Cash' | 'UPI' | 'Card' | 'Split' | 'Zero-Value Invoice'
    splitDetails?: { cash: number; upi: number; card: number }
    giftAllocated?: string
    notes?: string
    discountAuthorizedBy?: string
    couponOverride?: {
      couponId?: string | null
      couponCode?: string | null
      couponName?: string | null
      influencerId?: string | null
      influencerName?: string | null
      discountPercent?: number
      couponDiscountRupees?: number
      manualDiscountPercent?: number
      discountAuthorizedBy?: string | null
      subtotalRupees?: number
      taxRupees?: number
      grandTotalRupees?: number
      totalSavingsRupees?: number
      totalBillDiscountRupees?: number
      serverPersisted?: boolean
    }
  }) => Sale

  // Returns & Exchanges actions
  processReturn: (returnData: Omit<ReturnRecord, 'id' | 'returnNo' | 'date'> & { date?: string }) => ReturnRecord
  processExchange: (exchangeData: Omit<ExchangeRecord, 'id' | 'exchangeNo' | 'date' | 'status'> & { date?: string; status?: 'Completed' }) => ExchangeRecord
  cancelSale: (invoiceNo: string, reason?: string) => void

  // Gift Scheme actions
  addGiftScheme: (scheme: Omit<GiftScheme, 'id'>) => void
  updateGiftScheme: (id: string, updates: Partial<GiftScheme>) => void
  toggleGiftScheme: (id: string) => void

  // Staff & Attendance actions
  toggleStaffAttendance: (staffId: string) => void
  addStaffMember: (staff: Omit<StaffMember, 'id' | 'todaySales' | 'todayBills' | 'todayCheckedIn'>) => void
  updateStaffMember: (staffId: string, updates: Partial<StaffMember>) => void
  deleteStaffMember: (staffId: string) => void
  setCurrentCashier: (staff: StaffMember) => void
  clearAllData: () => void
  restoreBackup: (backupState: any) => void

  // Settings actions
  updateSettings: (updates: Partial<StoreSettings>) => void

  // Real Database & Cloud Sync
  dbStatus?: {
    connected: boolean
    latencyMs: number
    lastSyncedAt?: string
  }
  syncWithCloudDatabase: () => Promise<{ success: boolean; message: string }>
}

// Initial Data Seed with realistic Shared Barcodes and Multi-Unit bulk stock
const initialCategories: Category[] = [
  { id: 'cat-1', name: 'T-Shirts', code: 'TSH', defaultGstPercent: 5, description: 'Crew neck, polo, printed, oversized tees', status: 'active' },
  { id: 'cat-2', name: 'Shirts', code: 'SHR', defaultGstPercent: 5, description: 'Formal, casual checks, plain, linen shirts', status: 'active' },
  { id: 'cat-3', name: 'Jeans', code: 'JNS', defaultGstPercent: 12, description: 'Slim fit, straight, relaxed denim wear', status: 'active' },
  { id: 'cat-4', name: 'Trousers', code: 'TRS', defaultGstPercent: 12, description: 'Chinos, formal trousers, cargo pants', status: 'active' },
  { id: 'cat-7', name: 'Shorts', code: 'SHT', defaultGstPercent: 5, description: 'Cotton, bermuda, denim shorts', status: 'active' },
  { id: 'cat-5', name: 'Others', code: 'OTH', defaultGstPercent: 5, description: 'Jackets, hoodies & accessories', status: 'active' },
]

const initialProducts: Product[] = [
  {
    id: 'prod-1',
    name: 'Round Neck Cotton T-Shirt',
    sku: 'TS-RN-001',
    barcode: 'TSH1001', // Example from prompt
    barcodeMode: 'shared',
    hasSeparateSizeStock: true, // Situation B: Same barcode across sizes, separately tracked size inventory
    variants: [
      { id: 'var-1-m', size: 'M', currentStock: 20 },
      { id: 'var-1-l', size: 'L', currentStock: 20 },
      { id: 'var-1-xl', size: 'XL', currentStock: 10 },
    ],
    categoryId: 'cat-1',
    categoryName: 'T-Shirts',
    purchasePrice: 220,
    sellingPrice: 499, // ₹499 - 50 total pieces
    gstPercent: 5,
    currentStock: 50,
    minStockThreshold: 15,
    size: 'M, L, XL',
    color: 'Navy Blue',
    status: 'active',
  },
  {
    id: 'prod-2',
    name: 'Casual Checkered Shirt',
    sku: 'SH-CHK-002',
    barcode: 'SHIRT001', // Example from prompt: 100 bulk pieces, all use SHIRT001
    barcodeMode: 'shared',
    hasSeparateSizeStock: false, // Bulk combined stock
    categoryId: 'cat-2',
    categoryName: 'Shirts',
    purchasePrice: 480,
    sellingPrice: 899,
    gstPercent: 5,
    currentStock: 100, // 100 units share the same barcode
    minStockThreshold: 15,
    size: 'Free / 40',
    color: 'Navy & White Checks',
    status: 'active',
  },
  {
    id: 'prod-3',
    name: 'Black Slim T-Shirt',
    sku: 'TS-BLK-003',
    barcode: 'TSH001', // Example from Section 3: Same price ₹499 across different products
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    categoryId: 'cat-1',
    categoryName: 'T-Shirts',
    purchasePrice: 220,
    sellingPrice: 499,
    gstPercent: 5,
    currentStock: 45,
    minStockThreshold: 10,
    size: 'L',
    color: 'Jet Black',
    status: 'active',
  },
  {
    id: 'prod-4',
    name: 'White Crew T-Shirt',
    sku: 'TS-WHT-004',
    barcode: 'TSH002', // Example from Section 3: Same price ₹499, distinct barcode
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    categoryId: 'cat-1',
    categoryName: 'T-Shirts',
    purchasePrice: 220,
    sellingPrice: 499,
    gstPercent: 5,
    currentStock: 55,
    minStockThreshold: 10,
    size: 'L',
    color: 'Pure White',
    status: 'active',
  },
  {
    id: 'prod-5',
    name: 'Blue Vintage T-Shirt',
    sku: 'TS-BLU-005',
    barcode: 'TSH003', // Example from Section 3: Same price ₹499, distinct barcode
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    categoryId: 'cat-1',
    categoryName: 'T-Shirts',
    purchasePrice: 220,
    sellingPrice: 499,
    gstPercent: 5,
    currentStock: 35,
    minStockThreshold: 10,
    size: 'L',
    color: 'Royal Blue',
    status: 'active',
  },
  {
    id: 'prod-6',
    name: 'Slim Fit Indigo Denim Jeans',
    sku: 'JN-SLM-006',
    barcode: 'JNS1001',
    barcodeMode: 'shared',
    hasSeparateSizeStock: true,
    variants: [
      { id: 'var-6-30', size: '30', currentStock: 10 },
      { id: 'var-6-32', size: '32', currentStock: 18 },
      { id: 'var-6-34', size: '34', currentStock: 12 },
    ],
    categoryId: 'cat-3',
    categoryName: 'Jeans',
    purchasePrice: 750,
    sellingPrice: 1499,
    gstPercent: 12,
    currentStock: 40,
    minStockThreshold: 8,
    size: '30, 32, 34',
    color: 'Dark Indigo',
    status: 'active',
  },
  {
    id: 'prod-7',
    name: 'Cargo Trousers (6-Pocket)',
    sku: 'TR-CRG-007',
    barcode: 'TRS1001',
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    categoryId: 'cat-4',
    categoryName: 'Trousers',
    purchasePrice: 620,
    sellingPrice: 1299,
    gstPercent: 12,
    currentStock: 32,
    minStockThreshold: 6,
    size: '34',
    color: 'Olive Green',
    status: 'active',
  },
  {
    id: 'prod-8',
    name: 'Formal Cotton Trousers (Black)',
    sku: 'TR-FRM-008',
    barcode: 'TRS1002',
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    categoryId: 'cat-4',
    categoryName: 'Trousers',
    purchasePrice: 550,
    sellingPrice: 1199,
    gstPercent: 12,
    currentStock: 2, // Low stock alert
    minStockThreshold: 8,
    size: '32',
    color: 'Jet Black',
    status: 'active',
  },
  {
    id: 'prod-sh-pl-1008',
    name: 'Premium Cotton Shirt',
    sku: 'SQ-SH-PL-1008',
    barcode: 'SH1008',
    barcodeMode: 'shared',
    hasSeparateSizeStock: true,
    variants: [
      { id: 'var-sh-m', size: 'M', currentStock: 15 },
      { id: 'var-sh-l', size: 'L', currentStock: 25 },
      { id: 'var-sh-xl', size: 'XL', currentStock: 10 },
    ],
    categoryId: 'cat-2',
    categoryName: 'Shirts',
    purchasePrice: 650,
    sellingPrice: 1290,
    gstPercent: 5,
    currentStock: 50,
    minStockThreshold: 10,
    size: 'M, L, XL',
    color: 'Navy Blue',
    status: 'active',
  },
  {
    id: 'prod-tr-cas-2031',
    name: 'Casual Trouser',
    sku: 'SQ-TR-CAS-2031',
    barcode: 'TR2031',
    barcodeMode: 'shared',
    hasSeparateSizeStock: true,
    variants: [
      { id: 'var-tr-30', size: '30', currentStock: 12 },
      { id: 'var-tr-32', size: '32', currentStock: 18 },
      { id: 'var-tr-34', size: '34', currentStock: 10 },
    ],
    categoryId: 'cat-4',
    categoryName: 'Trousers',
    purchasePrice: 450,
    sellingPrice: 890,
    gstPercent: 12,
    currentStock: 40,
    minStockThreshold: 8,
    size: '30, 32, 34',
    color: 'Beige',
    status: 'active',
  },
  {
    id: 'prod-sh-ox-1156',
    name: 'Classic Oxford Shirt',
    sku: 'SQ-SH-OX-1156',
    barcode: 'SH1156',
    barcodeMode: 'shared',
    hasSeparateSizeStock: true,
    variants: [
      { id: 'var-ox-m', size: 'M', currentStock: 8 },
      { id: 'var-ox-l', size: 'L', currentStock: 24 },
      { id: 'var-ox-xl', size: 'XL', currentStock: 6 },
    ],
    categoryId: 'cat-2',
    categoryName: 'Shirts',
    purchasePrice: 720,
    sellingPrice: 1490,
    gstPercent: 5,
    currentStock: 38,
    minStockThreshold: 8,
    size: 'M, L, XL',
    color: 'Sky Blue',
    status: 'active',
  },
  {
    id: 'prod-jk-wl-4001',
    name: 'Executive Wool Blend Jacket',
    sku: 'SQ-JK-WL-4001',
    barcode: 'JK4001',
    barcodeMode: 'shared',
    hasSeparateSizeStock: true,
    variants: [
      { id: 'var-jk-40', size: '40', currentStock: 5 },
      { id: 'var-jk-42', size: '42', currentStock: 8 },
    ],
    categoryId: 'cat-5',
    categoryName: 'Others',
    purchasePrice: 2800,
    sellingPrice: 4990,
    gstPercent: 12,
    currentStock: 13,
    minStockThreshold: 3,
    size: '40, 42',
    color: 'Charcoal Gray',
    status: 'active',
  },
  {
    id: 'prod-m1',
    name: 'Basic T-Shirt (Round Neck)',
  sku: 'TS-BS-001',
  barcode: 'TSH001',
  barcodeMode: 'shared',
  hasSeparateSizeStock: false,
  categoryId: 'cat-1',
  categoryName: 'T-Shirts',
  purchasePrice: 220,
  sellingPrice: 499,
  gstPercent: 5,
  currentStock: 56,
  minStockThreshold: 10,
  size: 'L',
  color: 'Navy Blue',
  status: 'active',
  },
{
  id: 'prod-m2',
    name: 'Casual Shirt (Checks)',
      sku: 'SH-CHK-002',
        barcode: 'SHR002',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-2',
                categoryName: 'Shirts',
                  purchasePrice: 420,
                    sellingPrice: 899,
                      gstPercent: 5,
                        currentStock: 34,
                          minStockThreshold: 8,
                            size: 'M',
                              color: 'Navy Checks',
                                status: 'active',
  },
{
  id: 'prod-m3',
    name: 'Slim Fit Jeans',
      sku: 'JN-SLM-003',
        barcode: 'JNS003',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-3',
                categoryName: 'Jeans',
                  purchasePrice: 590,
                    sellingPrice: 1199,
                      gstPercent: 12,
                        currentStock: 28,
                          minStockThreshold: 6,
                            size: '32',
                              color: 'Medium Blue',
                                status: 'active',
  },
{
  id: 'prod-m4',
    name: 'Cargo Trousers',
      sku: 'TR-CRG-004',
        barcode: 'TR004',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-4',
                categoryName: 'Trousers',
                  purchasePrice: 720,
                    sellingPrice: 1499,
                      gstPercent: 12,
                        currentStock: 18,
                          minStockThreshold: 5,
                            size: '34',
                              color: 'Khaki',
                                status: 'active',
  },
{
  id: 'prod-m5',
    name: 'Polo T-Shirt',
      sku: 'TS-POL-005',
        barcode: 'POL005',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-1',
                categoryName: 'T-Shirts',
                  purchasePrice: 350,
                    sellingPrice: 749,
                      gstPercent: 5,
                        currentStock: 16,
                          minStockThreshold: 5,
                            size: 'L',
                              color: 'Emerald Green',
                                status: 'active',
  },
{
  id: 'prod-m6',
    name: 'Formal Shirt',
      sku: 'SH-FRM-006',
        barcode: 'SHR006',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-2',
                categoryName: 'Shirts',
                  purchasePrice: 480,
                    sellingPrice: 999,
                      gstPercent: 5,
                        currentStock: 22,
                          minStockThreshold: 5,
                            size: '40',
                              color: 'Crisp White',
                                status: 'active',
  },
{
  id: 'prod-m7',
    name: 'Regular Jeans',
      sku: 'JN-REG-007',
        barcode: 'JNS007',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-3',
                categoryName: 'Jeans',
                  purchasePrice: 620,
                    sellingPrice: 1299,
                      gstPercent: 12,
                        currentStock: 30,
                          minStockThreshold: 6,
                            size: '32',
                              color: 'Dark Denim',
                                status: 'active',
  },
{
  id: 'prod-m8',
    name: 'Striped Polo',
      sku: 'TS-STP-008',
        barcode: 'POL008',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-1',
                categoryName: 'T-Shirts',
                  purchasePrice: 390,
                    sellingPrice: 849,
                      gstPercent: 5,
                        currentStock: 26,
                          minStockThreshold: 5,
                            size: 'M',
                              color: 'Black / White',
                                status: 'active',
  },
{
  id: 'prod-m9',
    name: 'Denim Jacket',
      sku: 'JK-DNM-009',
        barcode: 'JKT009',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-5',
                categoryName: 'Others',
                  purchasePrice: 950,
                    sellingPrice: 1899,
                      gstPercent: 12,
                        currentStock: 26,
                          minStockThreshold: 4,
                            size: 'L',
                              color: 'Washed Blue',
                                status: 'active',
  },
{
  id: 'prod-m10',
    name: 'Hoodie',
      sku: 'HD-CL-010',
        barcode: 'HOD010',
          barcodeMode: 'shared',
            hasSeparateSizeStock: false,
              categoryId: 'cat-5',
                categoryName: 'Others',
                  purchasePrice: 680,
                    sellingPrice: 1399,
                      gstPercent: 12,
                        currentStock: 14,
                          minStockThreshold: 4,
                            size: 'XL',
                              color: 'Heather Grey',
                                status: 'active',
  },
]

const initialCustomers: Customer[] = [
  { id: 'cust-1', name: 'Raj Kumar', phone: '9840123456', email: 'raj.kumar@gmail.com', address: '12, 1st Cross, Anna Nagar', totalSpent: 18450, totalVisits: 14, lastVisit: 'Today', loyaltyPoints: 360 },
  { id: 'cust-2', name: 'Suresh M', phone: '9791088219', email: 'suresh.m@yahoo.com', address: '45/B, Gandhi Road', totalSpent: 9800, totalVisits: 8, lastVisit: 'Today', loyaltyPoints: 190 },
  { id: 'cust-3', name: 'Aravind K', phone: '9444155201', email: 'aravind.k@outlook.com', address: '8, Market Street', totalSpent: 12350, totalVisits: 9, lastVisit: 'Today', loyaltyPoints: 240 },
  { id: 'cust-4', name: 'Manoj R', phone: '9884211903', email: 'manoj.r@gmail.com', address: '78, Bazaar Avenue', totalSpent: 6400, totalVisits: 5, lastVisit: 'Yesterday', loyaltyPoints: 120 },
]

const initialVendors: Vendor[] = [
  { id: 'ven-1', name: 'Raymonds Fabric Mills', phone: '+91 98200 11223', email: 'sales@raymondmills.com', gstin: '27AAACR1234F1Z1', address: 'Plot 40, Textile Park, Ring Road, Surat', outstandingBalance: 8500, totalPurchases: 235568 },
  { id: 'ven-2', name: 'Denim Craft Apparel', phone: '+91 98450 33445', email: 'orders@denimcraft.in', gstin: '29AABCD5678G2Z3', address: '18, Industrial Estate, Peenya, Bangalore', outstandingBalance: 6000, totalPurchases: 217600 },
  { id: 'ven-3', name: 'Tirupur Knitwear & Cotton Mills', phone: '+91 94432 77889', email: 'dispatch@tirupurknits.com', gstin: '33AABCT9988H1Z4', address: '124, Avinashi Road, Tirupur', outstandingBalance: 0, totalPurchases: 195000 },
  { id: 'ven-4', name: 'Royal Linen & Silk Weavers', phone: '+91 98421 55667', email: 'info@royallinen.in', gstin: '33AABCR4455J1Z2', address: '55, Mill Road, Coimbatore', outstandingBalance: 0, totalPurchases: 120000 },
]

const initialPurchases: PurchaseInward[] = [
  {
    id: 'pur-092',
    invoiceNo: 'PUR-2026-092',
    vendorId: 'ven-1',
    vendorName: 'Raymonds Fabric Mills',
    vendorGstin: '27AAACR1234F1Z1',
    vendorPhone: '+91 98200 11223',
    date: '18 Nov 2026',
    items: [
      { productId: 'prod-2', productName: 'Casual Checkered Shirt', sku: 'SH-CHK-002', barcode: 'SHIRT001', variantSize: 'L', qty: 60, purchasePrice: 480, gstPercent: 5, total: 30240 },
      { productId: 'prod-3', productName: 'Slim Fit Denim Jeans', sku: 'JN-SLM-003', barcode: 'JNS1001', variantSize: '32', qty: 40, purchasePrice: 650, gstPercent: 12, total: 29120 },
      { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'M', qty: 50, purchasePrice: 240, gstPercent: 5, total: 12600 },
    ],
    subtotal: 66800,
    tax: 5160,
    grandTotal: 71960,
    paidAmount: 50000,
    balanceDue: 21960,
    status: 'Partial',
    paymentMethod: 'Bank NEFT Transfer',
    notes: 'Winter Festive Consignment Batch Nov 2026',
  },
  {
    id: 'pur-1',
    invoiceNo: 'PUR-2026-089',
    vendorId: 'ven-1',
    vendorName: 'Raymonds Fabric Mills',
    vendorGstin: '27AAACR1234F1Z1',
    vendorPhone: '+91 98200 11223',
    date: '10 Nov 2026',
    items: [
      { productId: 'prod-2', productName: 'Casual Checkered Shirt', sku: 'SH-CHK-002', barcode: 'SHIRT001', variantSize: 'L', qty: 50, purchasePrice: 480, gstPercent: 5, total: 25200 },
    ],
    subtotal: 24000,
    tax: 1200,
    grandTotal: 25200,
    paidAmount: 16700,
    balanceDue: 8500,
    status: 'Partial',
    paymentMethod: 'Bank NEFT',
    notes: 'Winter festive consignment - 1st lot',
  },
  {
    id: 'pur-2',
    invoiceNo: 'PUR-2026-088',
    vendorId: 'ven-2',
    vendorName: 'Denim Craft Apparel',
    vendorGstin: '29AABCD5678G2Z3',
    vendorPhone: '+91 98450 33445',
    date: '04 Nov 2026',
    items: [
      { productId: 'prod-3', productName: 'Slim Fit Denim Jeans', sku: 'JN-SLM-003', barcode: 'JNS1001', variantSize: '32', qty: 40, purchasePrice: 650, gstPercent: 12, total: 29120 },
      { productId: 'prod-3', productName: 'Slim Fit Denim Jeans', sku: 'JN-SLM-003', barcode: 'JNS1001', variantSize: '34', qty: 30, purchasePrice: 650, gstPercent: 12, total: 21840 },
      { productId: 'prod-4', productName: 'Cargo Trousers (Multi-Pocket)', sku: 'TR-CRG-004', barcode: 'CRG4001', variantSize: '32', qty: 40, purchasePrice: 550, gstPercent: 12, total: 24640 },
    ],
    subtotal: 67500,
    tax: 8100,
    grandTotal: 75600,
    paidAmount: 69600,
    balanceDue: 6000,
    status: 'Partial',
    paymentMethod: 'RTGS Transfer',
    notes: 'Premium denim batch - 200 GSM stretch denim',
  },
  {
    id: 'pur-3',
    invoiceNo: 'PUR-2026-087',
    vendorId: 'ven-3',
    vendorName: 'Tirupur Knitwear & Cotton Mills',
    vendorGstin: '33AABCT9988H1Z4',
    vendorPhone: '+91 94432 77889',
    date: '28 Oct 2026',
    items: [
      { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'M', qty: 100, purchasePrice: 240, gstPercent: 5, total: 25200 },
      { productId: 'prod-5', productName: 'Classic Polo T-Shirt', sku: 'TS-POLO-005', barcode: 'POLO101', variantSize: 'L', qty: 60, purchasePrice: 380, gstPercent: 5, total: 23940 },
    ],
    subtotal: 46800,
    tax: 2340,
    grandTotal: 49140,
    paidAmount: 49140,
    balanceDue: 0,
    status: 'Paid',
    paymentMethod: 'UPI / NetBanking',
    notes: '100% Combed Cotton biowash stock',
  },
  {
    id: 'pur-4',
    invoiceNo: 'PUR-2026-086',
    vendorId: 'ven-4',
    vendorName: 'Royal Linen & Silk Weavers',
    vendorGstin: '33AABCR4455J1Z2',
    vendorPhone: '+91 98421 55667',
    date: '19 Oct 2026',
    items: [
      { productId: 'prod-2', productName: 'Formal Pure Linen Shirt', sku: 'SH-LIN-007', barcode: 'LIN2001', variantSize: '40', qty: 40, purchasePrice: 720, gstPercent: 5, total: 30240 },
      { productId: 'prod-4', productName: 'Khaki Cotton Chinos', sku: 'TR-CHN-006', barcode: 'CHN3001', variantSize: '34', qty: 35, purchasePrice: 550, gstPercent: 12, total: 21560 },
    ],
    subtotal: 48050,
    tax: 3750,
    grandTotal: 51800,
    paidAmount: 51800,
    balanceDue: 0,
    status: 'Paid',
    paymentMethod: 'Cheque / Clearing',
    notes: 'Linen festival collection',
  },
  {
    id: 'pur-5',
    invoiceNo: 'PUR-2026-085',
    vendorId: 'ven-1',
    vendorName: 'Raymonds Fabric Mills',
    vendorGstin: '27AAACR1234F1Z1',
    vendorPhone: '+91 98200 11223',
    date: '08 Oct 2026',
    items: [
      { productId: 'prod-4', productName: 'Formal Tailored Trousers', sku: 'TR-FRM-008', barcode: 'FRM4002', variantSize: '32', qty: 45, purchasePrice: 590, gstPercent: 12, total: 29736 },
      { productId: 'prod-2', productName: 'Executive White Formal Shirt', sku: 'SH-WHT-009', barcode: 'SHIRT901', variantSize: '42', qty: 30, purchasePrice: 620, gstPercent: 5, total: 19530 },
    ],
    subtotal: 45150,
    tax: 4116,
    grandTotal: 49266,
    paidAmount: 49266,
    balanceDue: 0,
    status: 'Paid',
    paymentMethod: 'Bank Transfer',
    notes: 'Executive corporate wear stock',
  },
]

const initialSales: Sale[] = [
  {
    id: 'sale-1245',
    invoiceNo: 'INV-2026-001245',
    billingMode: 'GST',
    date: '19 Nov 2026, 02:14 PM',
    customerId: 'cust-arun',
    customerName: 'Arun Kumar',
    customerPhone: '+91 98765 43210',
    items: [
      { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'L', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
      { productId: 'prod-tr-cas-2031', productName: 'Casual Trouser', sku: 'SQ-TR-CAS-2031', barcode: 'TR2031', variantSize: '32', color: 'Beige', price: 1210, qty: 1, discount: 0, gstPercent: 12, total: 1210 },
      { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'L', color: 'Navy Blue', price: 950, qty: 1, discount: 0, gstPercent: 5, total: 950 },
    ],
    subtotal: 3450,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 172.5,
    grandTotal: 3450,
    paymentMethod: 'UPI',
    cashierName: 'Ravi',
    status: 'Completed',
    isPaid: true,
    paidAt: '19 Nov 2026, 02:14 PM',
    customerVisitsCount: 6,
    customerLoyaltyPoints: 340,
    returnStatus: 'None',
  },
  {
    id: 'sale-1244',
    invoiceNo: 'INV-2026-001244',
    billingMode: 'GST',
    date: '19 Nov 2026, 12:20 PM',
    customerId: 'cust-vignesh',
    customerName: 'Vignesh S',
    customerPhone: '+91 93456 77120',
    items: [
      { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'L', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
      { productId: 'prod-tr-cas-2031', productName: 'Casual Trouser', sku: 'SQ-TR-CAS-2031', barcode: 'TR2031', variantSize: '32', color: 'Beige', price: 890, qty: 1, discount: 0, gstPercent: 12, total: 890 },
    ],
    subtotal: 2180,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 109,
    grandTotal: 2180,
    paymentMethod: 'Cash',
    cashierName: 'Akash',
    status: 'Partially Returned',
    isPaid: true,
    paidAt: '19 Nov 2026, 12:20 PM',
    customerVisitsCount: 3,
    customerLoyaltyPoints: 120,
    returnStatus: 'Partially Returned',
  },
  {
    id: 'sale-1243',
    invoiceNo: 'INV-2026-001243',
    billingMode: 'GST',
    date: '18 Nov 2026, 07:46 PM',
    customerId: 'cust-karthik',
    customerName: 'Karthik R',
    customerPhone: '+91 90037 11223',
    items: [
      { productId: 'prod-jk-wl-4001', productName: 'Executive Wool Blend Jacket', sku: 'SQ-JK-WL-4001', barcode: 'JK4001', variantSize: '42', color: 'Charcoal Gray', price: 4990, qty: 1, discount: 0, gstPercent: 12, total: 4990 },
    ],
    subtotal: 4990,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 598.8,
    grandTotal: 4990,
    paymentMethod: 'Card',
    cashierName: 'Ravi',
    status: 'Returned',
    isPaid: true,
    paidAt: '18 Nov 2026, 07:46 PM',
    customerVisitsCount: 5,
    customerLoyaltyPoints: 210,
    returnStatus: 'Fully Returned',
    notes: 'Defective stitch pulled on mill seam - returned for cash refund',
  },
  {
    id: 'sale-1242',
    invoiceNo: 'INV-2026-001242',
    billingMode: 'Estimate',
    date: '18 Nov 2026, 05:10 PM',
    customerName: 'Walk-in Customer',
    customerPhone: '-',
    items: [
      { productId: 'prod-3', productName: 'Black Slim T-Shirt', sku: 'TS-BLK-003', barcode: 'TSH001', variantSize: 'L', color: 'Jet Black', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
      { productId: 'prod-4', productName: 'White Crew T-Shirt', sku: 'TS-WHT-004', barcode: 'TSH002', variantSize: 'L', color: 'Pure White', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
      { productId: 'prod-5', productName: 'Blue Vintage T-Shirt', sku: 'TS-BLU-005', barcode: 'TSH003', variantSize: 'L', color: 'Royal Blue', price: 490, qty: 1, discount: 0, gstPercent: 0, total: 490 },
    ],
    subtotal: 1470,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 0,
    grandTotal: 1470,
    paymentMethod: 'Cash',
    cashierName: 'Priya',
    status: 'Cancelled',
    isPaid: false,
    returnStatus: 'None',
    notes: 'Customer left without payment before packaging',
  },
  {
    id: 'sale-1241',
    invoiceNo: 'INV-2026-001241',
    billingMode: 'GST',
    date: '17 Nov 2026, 08:32 PM',
    customerId: 'cust-sathish',
    customerName: 'Sathish M',
    customerPhone: '+91 97890 66554',
    items: [
      { productId: 'prod-sh-ox-1156', productName: 'Classic Oxford Shirt', sku: 'SQ-SH-OX-1156', barcode: 'SH1156', variantSize: 'L', color: 'Sky Blue', price: 1470, qty: 1, discount: 0, gstPercent: 5, total: 1470 },
      { productId: 'prod-sh-pl-1008', productName: 'Premium Cotton Shirt', sku: 'SQ-SH-PL-1008', barcode: 'SH1008', variantSize: 'L', color: 'Navy Blue', price: 1290, qty: 1, discount: 0, gstPercent: 5, total: 1290 },
    ],
    subtotal: 2760,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 138,
    grandTotal: 2760,
    paymentMethod: 'UPI',
    cashierName: 'Akash',
    status: 'Converted',
    isPaid: true,
    paidAt: '17 Nov 2026, 08:32 PM',
    customerVisitsCount: 2,
    customerLoyaltyPoints: 140,
    returnStatus: 'None',
  },
  {
    id: 'sale-1',
    invoiceNo: 'INV-004328',
    billingMode: 'GST',
    date: '17 Nov 2026, 06:15 PM',
    customerId: 'cust-1',
    customerName: 'Raj Kumar',
    customerPhone: '9840123456',
    items: [
      { productId: 'prod-1', productName: 'Round Neck Cotton T-Shirt', sku: 'TS-RN-001', barcode: 'TSH1001', variantSize: 'M', color: 'Navy Blue', price: 499, qty: 1, discount: 0, gstPercent: 5, total: 499 },
      { productId: 'prod-2', productName: 'Casual Checkered Shirt', sku: 'SH-CHK-002', barcode: 'SHIRT001', variantSize: 'L', color: 'Navy & White Checks', price: 899, qty: 1, discount: 0, gstPercent: 5, total: 899 },
    ],
    subtotal: 1398,
    itemDiscountTotal: 0,
    billDiscount: 0,
    taxTotal: 69.9,
    grandTotal: 1398,
    paymentMethod: 'UPI',
    cashierName: 'Cashier 1',
    status: 'Completed',
    isPaid: true,
    paidAt: '17 Nov 2026, 06:15 PM',
    customerVisitsCount: 4,
    customerLoyaltyPoints: 180,
    claimedGift: 'Premium Cotton Handkerchief Set (3 Pcs)',
    totalSavings: 150,
    returnStatus: 'None',
  },
]

const initialReturns: ReturnRecord[] = [
  {
    id: 'ret-1',
    returnNo: 'RET-2026-0041',
    originalInvoiceNo: 'INV-2026-001243',
    date: '18 Nov 2026, 08:15 PM',
    customerName: 'Karthik R',
    customerPhone: '+91 90037 11223',
    returnedItems: [
      {
        productId: 'prod-jk-wl-4001',
        productName: 'Executive Wool Blend Jacket',
        variantSize: '42',
        color: 'Charcoal Gray',
        sku: 'SQ-JK-WL-4001',
        qty: 1,
        refundRate: 4990,
        totalRefund: 4990,
        condition: 'Damaged',
      },
    ],
    totalRefund: 4990,
    action: 'Cash Refund',
    reason: 'Defective Product / Stitch Pull',
    cashierName: 'Ravi',
    notes: 'Approved by Admin for mill damage replacement',
  },
]

const initialExchanges: ExchangeRecord[] = [
  {
    id: 'exch-1',
    exchangeNo: 'EXC-2026-0018',
    originalInvoiceNo: 'INV-2026-001241',
    date: '17 Nov 2026, 08:45 PM',
    customerName: 'Sathish M',
    customerPhone: '+91 97890 66554',
    returnedItem: {
      productId: 'prod-sh-pl-1008',
      productName: 'Premium Cotton Shirt',
      variantSize: 'L',
      color: 'Navy Blue',
      sku: 'SQ-SH-PL-1008',
      qty: 1,
      unitPrice: 1290,
      amount: 1290,
      condition: 'Available',
      reason: 'Wrong Size / Fit Issue',
    },
    replacementItem: {
      productId: 'prod-sh-ox-1156',
      productName: 'Classic Oxford Shirt',
      variantSize: 'L',
      color: 'Sky Blue',
      sku: 'SQ-SH-OX-1156',
      qty: 1,
      unitPrice: 1490,
      amount: 1490,
    },
    priceDifference: 200,
    paymentMethod: 'Cash',
    cashierName: 'Akash',
    status: 'Completed',
    notes: 'Exchanged size L navy shirt for sky blue Oxford shirt. Collected ₹200 cash.',
  },
]

const initialGiftSchemes: GiftScheme[] = [
  { id: 'gift-1', threshold: 2000, giftName: 'Premium Cotton Handkerchief Set (3 Pcs)', stock: 45, active: true, giftValue: 299 },
  { id: 'gift-2', threshold: 4000, giftName: 'Genuine Leather Key Ring + Socks Combo', stock: 32, active: true, giftValue: 499 },
  { id: 'gift-3', threshold: 6000, giftName: 'Men’s Reversible Leather Belt', stock: 24, active: true, giftValue: 799 },
  { id: 'gift-4', threshold: 8000, giftName: 'Executive Stainless Steel Watch / Fragrance', stock: 18, active: true, giftValue: 1199 },
  { id: 'gift-5', threshold: 10000, giftName: 'Italian Leather Bifold Wallet + Perfume', stock: 12, active: true, giftValue: 1499 },
  { id: 'gift-6', threshold: 15000, giftName: 'Smart Fitness Band / Cabin Duffel Bag', stock: 8, active: true, giftValue: 2499 },
  { id: 'gift-7', threshold: 18000, giftName: 'Premium 20-inch Hard Trolley Travel Luggage', stock: 5, active: true, giftValue: 3999 },
]

const initialStaff: StaffMember[] = [
  {
    id: 'staff-1',
    name: 'Admin (you)',
    username: 'admin',
    role: 'Admin',
    title: 'Store Administrator',
    phone: '9840011000',
    email: 'admin@alanmenswear.com',
    status: 'Active',
    lastSignIn: '19/11/2026, 11:19:55 am',
    todayCheckedIn: true,
    checkInTime: '09:30 AM',
    todaySales: 2850,
    todayBills: 1,
  },
  {
    id: 'staff-2',
    name: 'Cashier',
    username: 'cashier',
    role: 'Cashier 1',
    title: 'POS Cashier',
    phone: '9840022000',
    email: 'cashier@alanmenswear.com',
    status: 'Active',
    lastSignIn: '—',
    todayCheckedIn: true,
    checkInTime: '10:00 AM',
    todaySales: 10998,
    todayBills: 2,
  },
]

const initialSettings: StoreSettings = {
  storeName: 'ALAN',
  storeAddress: 'No. 42, Main Bazaar Road, Opp. City Clock Tower',
  storePhone: '+91 98400 98400',
  gstin: '33AABCS1234F1Z5',
  merchantUpiName: 'ALAN',
  requireOwnerAuthForDiscountAbove: 20,
  invoicePrefix: 'INV-',
  defaultGst: 5,
  receiptFooter: 'Thank you for shopping at ALAN! Exchange valid within 3 Days from Billing Date.',
  printerWidth: 80,
  roundingEnabled: true,
  receiptPrinterName: '',
  autoPrintReceipt: true,
  labelPrinterName: '',
  labelRollType: '3 x (35 x 25 mm) · 111 mm roll',
  brandNameOnLabels: 'ALAN',
  labelWidthMm: 35,
  labelHeightMm: 25,
  labelsPerRow: 3,
  gapBetweenLabelsMm: 2,
  gapBetweenRowsMm: 3,
  edgeMarginMm: 1,
}

export const usePosStore = create<PosState>()(
  persist(
    (set, get) => ({
      products: initialProducts,
      categories: initialCategories,
      customers: initialCustomers,
      vendors: initialVendors,
      purchases: initialPurchases,
      sales: initialSales,
      returns: initialReturns,
      exchanges: initialExchanges,
      giftSchemes: initialGiftSchemes,
      stockMovements: [],
      staff: initialStaff,
      settings: initialSettings,

      activeCart: [],
      heldBills: [],
      selectedCustomer: null,
      billDiscountPercent: 0,
      currentCashier: initialStaff[0],
      claimedGift: null,
      voucherDiscountAmount: 0,
      dbStatus: { connected: true, latencyMs: 35, lastSyncedAt: 'Connected to Neon PostgreSQL' },

      // Products CRUD
      addProduct: (prodData) => {
        const state = get()

        // Barcode uniqueness check across active products
        const cleanBarcode = prodData.barcode.trim()
        const duplicate = state.products.find(
          (p) => p.status === 'active' && p.barcode.toLowerCase() === cleanBarcode.toLowerCase()
        )
        if (duplicate) {
          throw new Error(`Barcode "${cleanBarcode}" is already assigned to active product "${duplicate.name}". Barcodes must be unique across products.`)
        }

        // Calculate combined stock from variants if separate stock is enabled
        let finalStock = prodData.currentStock
        if (prodData.hasSeparateSizeStock && prodData.variants && prodData.variants.length > 0) {
          finalStock = prodData.variants.reduce((acc, v) => acc + (v.currentStock || 0), 0)
        }

        const newProduct: Product = {
          ...prodData,
          id: `prod-${Date.now()}`,
          barcode: cleanBarcode,
          currentStock: finalStock,
          barcodeMode: prodData.barcodeMode || 'shared',
          hasSeparateSizeStock: !!prodData.hasSeparateSizeStock,
          barcodeHistory: [],
        }

        set((s) => ({
          products: [newProduct, ...s.products],
          stockMovements: [
            {
              id: `sm-${Date.now()}`,
              productId: newProduct.id,
              productName: newProduct.name,
              type: 'INWARD',
              quantity: newProduct.currentStock,
              previousStock: 0,
              newStock: newProduct.currentStock,
              reference: 'Opening Stock',
              reason: 'Product Creation',
              timestamp: new Date().toLocaleString('en-IN'),
              staffName: s.currentCashier.name,
            },
            ...s.stockMovements,
          ],
        }))

        // Sync product to Neon PostgreSQL backend
        dbService.saveProduct(newProduct).catch(console.warn)

        return newProduct
      },

      updateProduct: (id, updates) => {
        const state = get()

        // If barcode is being updated, enforce uniqueness
        if (updates.barcode) {
          const clean = updates.barcode.trim()
          const duplicate = state.products.find(
            (p) => p.id !== id && p.status === 'active' && p.barcode.toLowerCase() === clean.toLowerCase()
          )
          if (duplicate) {
            throw new Error(`Barcode "${clean}" is already in use by product "${duplicate.name}".`)
          }
        }

        set((s) => ({
          products: s.products.map((p) => {
            if (p.id !== id) return p

            // Recalculate combined stock if variants are updated
            let currentStock = updates.currentStock !== undefined ? updates.currentStock : p.currentStock
            if (updates.hasSeparateSizeStock && updates.variants && updates.variants.length > 0) {
              currentStock = updates.variants.reduce((acc, v) => acc + (v.currentStock || 0), 0)
            }

            return {
              ...p,
              ...updates,
              currentStock,
            }
          }),
        }))

        // Sync update to Neon PostgreSQL backend
        const updatedProd = get().products.find((p) => p.id === id)
        if (updatedProd) dbService.saveProduct(updatedProd).catch(console.warn)
      },

      // Update Barcode with Audit Logging
      updateProductBarcode: (id, newBarcode, staffName) => {
        const state = get()
        const clean = newBarcode.trim()
        const target = state.products.find((p) => p.id === id)

        if (!target) return { success: false, error: 'Product not found.' }
        if (target.barcode === clean) return { success: true } // No change

        // Check uniqueness across other products
        const duplicate = state.products.find(
          (p) => p.id !== id && p.status === 'active' && p.barcode.toLowerCase() === clean.toLowerCase()
        )
        if (duplicate) {
          return {
            success: false,
            error: `Cannot assign barcode "${clean}". It is already assigned to "${duplicate.name}".`,
          }
        }

        const logRecord: BarcodeHistoryRecord = {
          oldBarcode: target.barcode,
          newBarcode: clean,
          changedAt: new Date().toLocaleString('en-IN'),
          changedBy: staffName,
        }

        set((s) => ({
          products: s.products.map((p) =>
            p.id === id
              ? {
                ...p,
                barcode: clean,
                barcodeHistory: [logRecord, ...(p.barcodeHistory || [])],
              }
              : p
          ),
        }))

        return { success: true }
      },

      // Update Selling Price without altering past invoices
      updateProductSellingPrice: (id, newPrice) => {
        set((s) => ({
          products: s.products.map((p) =>
            p.id === id ? { ...p, sellingPrice: Number(newPrice) } : p
          ),
        }))
      },

      deleteProduct: (id) => {
        set((s) => ({
          products: s.products.filter((p) => p.id !== id),
        }))
        dbService.deleteProduct(id).catch(console.warn)
      },

      // Fast Barcode Scanner Resolver
      resolveBarcodeScan: (barcodeInput) => {
        const state = get()
        const clean = barcodeInput.trim()

        if (!clean) return { requiresVariantSelection: false, error: 'Empty barcode.' }

        // 1. Try matching primary barcode (shared barcode)
        let product = state.products.find(
          (p) => p.status === 'active' && p.barcode.toLowerCase() === clean.toLowerCase()
        )

        // 2. If not found by primary, check variant barcodes or SKU
        let matchedVariant: ProductVariant | undefined
        if (!product) {
          for (const p of state.products) {
            if (p.status !== 'active') continue
            if (p.sku.toLowerCase() === clean.toLowerCase()) {
              product = p
              break
            }
            if (p.variants) {
              const v = p.variants.find(
                (va) => va.barcode && va.barcode.toLowerCase() === clean.toLowerCase()
              )
              if (v) {
                product = p
                matchedVariant = v
                break
              }
            }
          }
        }

        if (!product) {
          return { requiresVariantSelection: false, error: `Product with barcode "${clean}" not found.` }
        }

        // Situation B: Same barcode across sizes, separately tracked size inventory
        if (product.hasSeparateSizeStock && product.variants && product.variants.length > 1 && !matchedVariant) {
          return {
            product,
            requiresVariantSelection: true,
          }
        }

        return {
          product,
          matchedVariant,
          requiresVariantSelection: false,
        }
      },

      // Categories CRUD
      addCategory: (catData) => {
        const newCat: Category = {
          ...catData,
          id: `cat-${Date.now()}`,
        }
        set((s) => ({
          categories: [...s.categories, newCat],
        }))
        dbService.saveCategory(newCat).catch(console.warn)
      },

      updateCategory: (id, updates) => {
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        }))
      },

      deleteCategory: (id) => {
        set((s) => ({
          categories: s.categories.filter((c) => c.id !== id),
        }))
      },

      // Customers CRUD
      addCustomer: (custData) => {
        const newCust: Customer = {
          ...custData,
          id: `cust-${Date.now()}`,
          totalSpent: 0,
          totalVisits: 0,
          lastVisit: 'Never',
          loyaltyPoints: 0,
        }
        set((s) => ({
          customers: [newCust, ...s.customers],
        }))
        dbService.saveCustomer(newCust).catch(console.warn)
        return newCust
      },

      updateCustomer: (id, updates) => {
        set((s) => ({
          customers: s.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
        }))
        const updated = get().customers.find((c) => c.id === id)
        if (updated) dbService.saveCustomer(updated).catch(console.warn)
      },

      deleteCustomer: (id) => {
        set((s) => ({
          customers: s.customers.filter((c) => c.id !== id),
        }))
      },

      // Vendors CRUD
      addVendor: (venData) => {
        const newVendor: Vendor = {
          ...venData,
          id: `ven-${Date.now()}`,
          outstandingBalance: 0,
          totalPurchases: 0,
        }
        set((s) => ({
          vendors: [...s.vendors, newVendor],
        }))
        dbService.saveVendor(newVendor).catch(console.warn)
      },

      updateVendor: (id, updates) => {
        set((s) => ({
          vendors: s.vendors.map((v) => (v.id === id ? { ...v, ...updates } : v)),
        }))
      },

      deleteVendor: (id) => {
        set((s) => ({
          vendors: s.vendors.filter((v) => v.id !== id),
        }))
      },

      recordVendorPayment: (vendorId, amount) => {
        set((s) => ({
          vendors: s.vendors.map((v) =>
            v.id === vendorId
              ? { ...v, outstandingBalance: Math.max(0, v.outstandingBalance - amount) }
              : v
          ),
        }))
      },

      // Stock adjustment
      adjustStock: (productId, deltaQty, reason, staffName, variantSize) => {
        set((s) => {
          const product = s.products.find((p) => p.id === productId)
          if (!product) return s

          const prevStock = product.currentStock
          const newStock = Math.max(0, prevStock + deltaQty)

          // Update variant stock if applicable
          let updatedVariants = product.variants
          if (variantSize && product.variants) {
            updatedVariants = product.variants.map((v) =>
              v.size === variantSize ? { ...v, currentStock: Math.max(0, v.currentStock + deltaQty) } : v
            )
          }

          const newMovement: StockMovement = {
            id: `sm-${Date.now()}`,
            productId,
            productName: product.name,
            variantSize,
            type: 'ADJUSTMENT',
            quantity: deltaQty,
            previousStock: prevStock,
            newStock,
            reference: 'Manual Adjustment',
            reason,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName,
          }

          return {
            products: s.products.map((p) =>
              p.id === productId ? { ...p, currentStock: newStock, variants: updatedVariants } : p
            ),
            stockMovements: [newMovement, ...s.stockMovements],
          }
        })
      },

      // Purchase Inward (Multi-Unit bulk stock received under existing barcode)
      createPurchaseInward: (purchaseData) => {
        const invNumber = purchaseData.invoiceNo?.trim() || `PUR-${new Date().getFullYear()}-${String(get().purchases.length + 101).padStart(3, '0')}`
        const safeItems = purchaseData.items || []
        const newPurchase: PurchaseInward = {
          ...purchaseData,
          items: safeItems,
          id: `pur-${Date.now()}`,
          invoiceNo: invNumber,
        }

        set((s) => {
          // Increase stock for existing products without duplicating them
          const updatedProducts = s.products.map((prod) => {
            const inwardItems = safeItems.filter((i) => i.productId === prod.id)
            if (inwardItems.length === 0) return prod

            const totalAdded = inwardItems.reduce((acc, i) => acc + i.qty, 0)
            let updatedVariants = prod.variants

            if (prod.hasSeparateSizeStock && prod.variants) {
              updatedVariants = prod.variants.map((v) => {
                const matchItem = inwardItems.find((i) => i.variantSize === v.size)
                if (matchItem) {
                  return { ...v, currentStock: v.currentStock + matchItem.qty }
                }
                return v
              })
            }

            return {
              ...prod,
              currentStock: prod.currentStock + totalAdded,
              variants: updatedVariants,
            }
          })

          const updatedVendors = s.vendors.map((v) => {
            if (v.id === purchaseData.vendorId) {
              return {
                ...v,
                outstandingBalance: v.outstandingBalance + purchaseData.balanceDue,
                totalPurchases: v.totalPurchases + purchaseData.grandTotal,
              }
            }
            return v
          })

          const newMovements: StockMovement[] = (purchaseData.items || []).map((item) => ({
            id: `sm-${Date.now()}-${item.productId}`,
            productId: item.productId,
            productName: item.productName,
            variantSize: item.variantSize,
            type: 'INWARD',
            quantity: item.qty,
            previousStock: (s.products.find((p) => p.id === item.productId)?.currentStock || 0),
            newStock: (s.products.find((p) => p.id === item.productId)?.currentStock || 0) + item.qty,
            reference: invNumber,
            reason: `Purchase Inward from ${purchaseData.vendorName}`,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName: s.currentCashier.name,
          }))

          return {
            purchases: [newPurchase, ...s.purchases],
            products: updatedProducts,
            vendors: updatedVendors,
            stockMovements: [...newMovements, ...s.stockMovements],
          }
        })

        return newPurchase
      },

      recordPurchasePayment: (purchaseId, amount) => {
        set((s) => {
          let vendorIdToUpdate = ''
          const updatedPurchases = s.purchases.map((p) => {
            if (p.id === purchaseId) {
              vendorIdToUpdate = p.vendorId
              const newPaid = p.paidAmount + amount
              const newBalance = Math.max(0, p.grandTotal - newPaid)
              return {
                ...p,
                paidAmount: newPaid,
                balanceDue: newBalance,
                status: (newBalance === 0 ? 'Paid' : 'Partial') as 'Paid' | 'Partial' | 'Unpaid',
              }
            }
            return p
          })

          const updatedVendors = s.vendors.map((v) => {
            if (v.id === vendorIdToUpdate) {
              return {
                ...v,
                outstandingBalance: Math.max(0, v.outstandingBalance - amount),
              }
            }
            return v
          })

          return {
            purchases: updatedPurchases,
            vendors: updatedVendors,
          }
        })
      },

      // POS CART LOGIC — Same Barcode Multiple Units (Increments qty, stable cartKey)
      addToCart: (product, qty = 1, variant) => {
        const state = get()

        // Determine available stock
        const availableStock = variant ? variant.currentStock : product.currentStock

        // Generate stable cartKey
        const variantSuffix = variant?.size || 'main'
        const cartKey = `${product.id}_${variantSuffix}`

        const existing = state.activeCart.find((item) => item.cartKey === cartKey)
        const currentInCart = existing ? existing.qty : 0

        // Stock check
        if (currentInCart + qty > availableStock) {
          return {
            success: false,
            error: `Only ${availableStock} units available in stock. Cannot add ${currentInCart + qty}.`,
          }
        }

        if (existing) {
          const newQty = existing.qty + qty
          const discountAmount = (existing.unitPrice * existing.discountPercent) / 100
          const totalPrice = (existing.unitPrice - discountAmount) * newQty

          set((s) => ({
            activeCart: s.activeCart.map((item) =>
              item.cartKey === cartKey ? { ...item, qty: newQty, totalPrice } : item
            ),
          }))
        } else {
          const unitPrice = product.sellingPrice
          const discountAmount = 0
          const totalPrice = unitPrice * qty

          const newItem: CartItem = {
            cartKey,
            product,
            selectedVariant: variant,
            barcodeSnapshot: variant?.barcode || product.barcode,
            qty,
            discountPercent: 0,
            discountAmount,
            unitPrice,
            totalPrice,
          }

          set((s) => ({
            activeCart: [...s.activeCart, newItem],
          }))
        }

        return { success: true }
      },

      removeFromCart: (cartKey) => {
        set((s) => ({
          activeCart: s.activeCart.filter((item) => item.cartKey !== cartKey),
        }))
      },

      updateCartItemQty: (cartKey, qty) => {
        if (qty <= 0) {
          get().removeFromCart(cartKey)
          return
        }

        const state = get()
        const target = state.activeCart.find((item) => item.cartKey === cartKey)
        if (!target) return

        const maxAvailable = target.selectedVariant ? target.selectedVariant.currentStock : target.product.currentStock
        if (qty > maxAvailable) {
          alert(`Cannot exceed available stock of ${maxAvailable} units.`)
          return
        }

        set((s) => ({
          activeCart: s.activeCart.map((item) => {
            if (item.cartKey === cartKey) {
              const discountAmount = (item.unitPrice * item.discountPercent) / 100
              const totalPrice = (item.unitPrice - discountAmount) * qty
              return { ...item, qty, totalPrice }
            }
            return item
          }),
        }))
      },

      updateCartItemDiscount: (cartKey, discountPercent) => {
        set((s) => ({
          activeCart: s.activeCart.map((item) => {
            if (item.cartKey === cartKey) {
              const clampedPercent = Math.min(100, Math.max(0, discountPercent))
              const discountAmount = (item.unitPrice * clampedPercent) / 100
              const totalPrice = (item.unitPrice - discountAmount) * item.qty
              return { ...item, discountPercent: clampedPercent, discountAmount, totalPrice }
            }
            return item
          }),
        }))
      },

      setBillDiscountPercent: (percent) => {
        set({ billDiscountPercent: Math.min(100, Math.max(0, percent)) })
      },

      setSelectedCustomer: (customer) => {
        set({ selectedCustomer: customer })
      },

      clearCart: () => {
        set({
          activeCart: [],
          selectedCustomer: null,
          billDiscountPercent: 0,
          claimedGift: null,
          voucherDiscountAmount: 0,
        })
      },

      holdCurrentBill: (name) => {
        const state = get()
        if (state.activeCart.length === 0) return

        const billName = name || `Bill #${state.heldBills.length + 1} (${state.selectedCustomer?.name || 'Walk-in'})`
        const newHeld = {
          id: `held-${Date.now()}`,
          name: billName,
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          cart: [...state.activeCart],
          customer: state.selectedCustomer || undefined,
        }

        set({
          heldBills: [...state.heldBills, newHeld],
          activeCart: [],
          selectedCustomer: null,
          billDiscountPercent: 0,
          claimedGift: null,
          voucherDiscountAmount: 0,
        })
      },

      resumeHeldBill: (heldBillId) => {
        const state = get()
        const target = state.heldBills.find((b) => b.id === heldBillId)
        if (!target) return

        set({
          activeCart: target.cart,
          selectedCustomer: target.customer || null,
          heldBills: state.heldBills.filter((b) => b.id !== heldBillId),
        })
      },

      deleteHeldBill: (heldBillId) => {
        set((s) => ({
          heldBills: s.heldBills.filter((b) => b.id !== heldBillId),
        }))
      },

      // Claim Gift & Voucher Actions
      claimGift: (gift) => {
        const state = get()
        const filteredCart = state.activeCart.filter((item) => !item.product.id.startsWith('gift-'))

        const giftProduct: Product = {
          id: `gift-${gift.id}`,
          name: `🎁 [FREE GIFT] ${gift.name}`,
          sku: `GIFT-${gift.id.toUpperCase()}`,
          barcode: `GIFT${gift.id.replace(/\D/g, '') || '99'}`,
          barcodeMode: 'shared',
          hasSeparateSizeStock: false,
          categoryId: 'cat-5',
          categoryName: 'Promotions',
          purchasePrice: 0,
          sellingPrice: gift.value,
          gstPercent: 0,
          currentStock: 999,
          minStockThreshold: 0,
          size: 'Free Size',
          color: 'Gift Pack',
          status: 'active',
        }

        const giftCartItem: CartItem = {
          cartKey: `gift_${gift.id}`,
          product: giftProduct,
          barcodeSnapshot: `GIFT-${gift.id}`,
          qty: 1,
          unitPrice: gift.value,
          discountPercent: 100, // 100% OFF - Price Minus
          discountAmount: gift.value, // Exactly matches unit price
          totalPrice: 0, // ₹0 net payable
        }

        set({
          activeCart: [...filteredCart, giftCartItem],
          claimedGift: gift,
        })
      },

      removeClaimedGift: () => {
        set((s) => ({
          activeCart: s.activeCart.filter((item) => !item.product.id.startsWith('gift-')),
          claimedGift: null,
          voucherDiscountAmount: 0,
        }))
      },

      claimVoucherDiscount: (amount) => {
        const state = get()
        const filteredCart = state.activeCart.filter((item) => !item.product.id.startsWith('gift-'))

        const voucherProduct: Product = {
          id: `gift-voucher-${Date.now()}`,
          name: `🎁 [GIFT VOUCHER] Customer Points Discount`,
          sku: `VOUCHER-${amount}`,
          barcode: `VOUCH-${amount}`,
          barcodeMode: 'shared',
          hasSeparateSizeStock: false,
          categoryId: 'cat-5',
          categoryName: 'Promotions',
          purchasePrice: 0,
          sellingPrice: amount,
          gstPercent: 0,
          currentStock: 999,
          minStockThreshold: 0,
          size: 'Voucher',
          color: 'Loyalty',
          status: 'active',
        }

        const voucherCartItem: CartItem = {
          cartKey: `gift_voucher`,
          product: voucherProduct,
          barcodeSnapshot: `VOUCH-${amount}`,
          qty: 1,
          unitPrice: amount,
          discountPercent: 100,
          discountAmount: amount,
          totalPrice: 0,
        }

        set({
          activeCart: [...filteredCart, voucherCartItem],
          claimedGift: {
            id: 'customer-voucher',
            name: `Gift Voucher Balance Redeemed (₹${amount})`,
            value: amount,
          },
          voucherDiscountAmount: amount,
        })
      },

      clearVoucherDiscount: () => {
        set((s) => ({
          activeCart: s.activeCart.filter((item) => !item.product.id.startsWith('gift-')),
          claimedGift: null,
          voucherDiscountAmount: 0,
        }))
      },

      // Complete Checkout with Atomic Stock Deduction
      completeCheckout: (payment) => {
        const state = get()
        const { activeCart, selectedCustomer, billDiscountPercent, currentCashier, settings } = state

        // 1. Re-validate inventory concurrency before finalizing sale (skip promotional gift items)
        for (const item of activeCart) {
          if (item.product.id.startsWith('gift-')) continue
          const freshProd = state.products.find((p) => p.id === item.product.id)
          if (!freshProd) throw new Error(`Product ${item.product.name} no longer exists.`)

          const currentStock = item.selectedVariant
            ? freshProd.variants?.find((v) => v.size === item.selectedVariant?.size)?.currentStock || 0
            : freshProd.currentStock

          if (currentStock < item.qty) {
            throw new Error(`Insufficient stock for "${item.product.name} ${item.selectedVariant?.size || ''}". Available: ${currentStock}, Requested: ${item.qty}`)
          }
        }

        // Calculations (aligned with proportional tax scaling & 100% zero-value invoice support)
        const subtotal =
          payment.couponOverride?.subtotalRupees !== undefined
            ? payment.couponOverride.subtotalRupees
            : activeCart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0)
        const itemDiscountTotal = activeCart.reduce((sum, item) => sum + item.discountAmount * item.qty, 0)
        const subtotalAfterItemDiscounts = Math.max(0, subtotal - itemDiscountTotal - state.voucherDiscountAmount)
        const manualBillDiscount = (subtotalAfterItemDiscounts * billDiscountPercent) / 100
        const afterManual = Math.max(0, subtotalAfterItemDiscounts - manualBillDiscount)
        const couponDiscountRupees = payment.couponOverride?.couponDiscountRupees
          ? Math.min(afterManual, Math.max(0, payment.couponOverride.couponDiscountRupees))
          : 0
        const billDiscount =
          payment.couponOverride?.totalBillDiscountRupees !== undefined
            ? payment.couponOverride.totalBillDiscountRupees
            : Number((manualBillDiscount + couponDiscountRupees).toFixed(2))
        const taxableAmount = Math.max(0, afterManual - couponDiscountRupees)

        const rawTaxTotal = activeCart.reduce((acc, item) => {
          if (item.product.id.startsWith('gift-')) return acc
          const itemNet = (item.unitPrice - item.discountAmount) * item.qty
          return acc + (itemNet * item.product.gstPercent) / 100
        }, 0)
        const taxScale = Math.max(0, Math.min(1, taxableAmount / Math.max(1, subtotal - itemDiscountTotal)))
        const taxTotal =
          payment.couponOverride?.taxRupees !== undefined
            ? payment.couponOverride.taxRupees
            : Number((rawTaxTotal * taxScale).toFixed(2))

        const calculatedGrandTotal = taxableAmount + taxTotal
        const roundedFallback = settings.roundingEnabled ? Math.round(calculatedGrandTotal) : Number(calculatedGrandTotal.toFixed(2))
        const grandTotal =
          payment.couponOverride?.grandTotalRupees !== undefined
            ? payment.couponOverride.grandTotalRupees
            : roundedFallback
        const effectivePaymentMethod =
          grandTotal === 0 ? ('Zero-Value Invoice' as const) : payment.method

        const invoiceNumber = `${settings.invoicePrefix}${String(state.sales.length + 4329).padStart(6, '0')}`

        const saleItems: SaleItem[] = activeCart.map((item) => ({
          productId: item.product.id,
          productName: item.selectedVariant
            ? `${item.product.name} (${item.selectedVariant.size})`
            : item.product.name,
          variantId: item.selectedVariant?.id,
          variantSize: item.selectedVariant?.size,
          sku: item.product.sku,
          barcode: item.barcodeSnapshot, // Immutable historical barcode snapshot
          price: item.unitPrice,
          qty: item.qty,
          discount: item.discountAmount,
          gstPercent: item.product.gstPercent,
          total: item.totalPrice,
        }))

        // Check if gift or voucher claimed
        const isGiftClaimed = Boolean(
          payment.giftAllocated ||
          state.claimedGift ||
          state.voucherDiscountAmount > 0 ||
          activeCart.some((i) => i.product.id.startsWith('gift-'))
        )
        const giftItemInCart = activeCart.find((i) => i.product.id.startsWith('gift-'))
        const effectiveGiftName = payment.giftAllocated || state.claimedGift?.name || (giftItemInCart ? giftItemInCart.product.name.replace('🎁 [FREE GIFT] ', '').replace('🎁 ', '') : undefined)

        const customerVisits = selectedCustomer ? (selectedCustomer.totalVisits || 0) + 1 : 1
        // If a gift or voucher was claimed, customer voucher points reset to 0 so they start from 0 for their next cycle!
        const customerPoints = selectedCustomer
          ? isGiftClaimed
            ? 0
            : (selectedCustomer.loyaltyPoints || 0) + Math.floor(grandTotal / 50)
          : 0

        const nowIsoString = new Date().toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
        const totalSavings =
          payment.couponOverride?.totalSavingsRupees !== undefined
            ? payment.couponOverride.totalSavingsRupees
            : (itemDiscountTotal || 0) + (billDiscount || 0) + (state.voucherDiscountAmount || 0)

        const newSale: Sale = {
          id: `sale-${Date.now()}`,
          invoiceNo: invoiceNumber,
          date: `Today, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
          customerId: selectedCustomer?.id,
          customerName: selectedCustomer ? selectedCustomer.name : 'Walk-in Customer',
          customerPhone: selectedCustomer?.phone,
          items: saleItems,
          subtotal,
          itemDiscountTotal,
          billDiscount,
          taxTotal,
          grandTotal,
          paymentMethod: effectivePaymentMethod,
          splitDetails: payment.splitDetails,
          cashierName: currentCashier.name,
          giftItemAllocated: effectiveGiftName,
          claimedGift: effectiveGiftName,
          notes: payment.notes,
          status: 'Completed',
          isPaid: true,
          paidAt: nowIsoString,
          customerVisitsCount: customerVisits,
          customerLoyaltyPoints: customerPoints,
          totalSavings,
          couponDiscount: couponDiscountRupees > 0 ? couponDiscountRupees : undefined,
          couponCode: payment.couponOverride?.couponCode || undefined,
          couponId: payment.couponOverride?.couponId || undefined,
          couponName: payment.couponOverride?.couponName || undefined,
          influencerId: payment.couponOverride?.influencerId || undefined,
          influencerName: payment.couponOverride?.influencerName || undefined,
          manualDiscountPercent: billDiscountPercent > 0 ? billDiscountPercent : undefined,
          discountAuthorizedBy: payment.discountAuthorizedBy || payment.couponOverride?.discountAuthorizedBy || undefined,
          returnStatus: 'None',
        }

        // 2. ATOMIC STOCK DEDUCTION: Deduct only after successful checkout completion (skip gift items)
        const updatedProducts = state.products.map((prod) => {
          if (prod.id.startsWith('gift-')) return prod
          const cartItemsForProd = activeCart.filter((i) => i.product.id === prod.id && !i.product.id.startsWith('gift-'))
          if (cartItemsForProd.length === 0) return prod

          const totalDeduction = cartItemsForProd.reduce((acc, i) => acc + i.qty, 0)
          let updatedVariants = prod.variants

          if (prod.hasSeparateSizeStock && prod.variants) {
            updatedVariants = prod.variants.map((v) => {
              const matchCart = cartItemsForProd.find((i) => i.selectedVariant?.size === v.size)
              if (matchCart) {
                return { ...v, currentStock: Math.max(0, v.currentStock - matchCart.qty) }
              }
              return v
            })
          }

          return {
            ...prod,
            currentStock: Math.max(0, prod.currentStock - totalDeduction),
            variants: updatedVariants,
          }
        })

        // 3. Record Audit Movement (skip gift items)
        const movements: StockMovement[] = activeCart
          .filter((item) => !item.product.id.startsWith('gift-'))
          .map((item) => ({
            id: `sm-${Date.now()}-${item.product.id}-${item.selectedVariant?.size || 'main'}`,
            productId: item.product.id,
            productName: item.product.name,
            variantSize: item.selectedVariant?.size,
            type: 'SALE',
            quantity: -item.qty,
            previousStock: item.selectedVariant ? item.selectedVariant.currentStock : item.product.currentStock,
            newStock: Math.max(0, (item.selectedVariant ? item.selectedVariant.currentStock : item.product.currentStock) - item.qty),
            reference: invoiceNumber,
            reason: `Sale to ${newSale.customerName}`,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName: currentCashier.name,
          }))

        // 4. Update customer stats & reset voucher balance to 0 if gift claimed
        let updatedCustomers = state.customers
        if (selectedCustomer) {
          updatedCustomers = state.customers.map((c) => {
            if (c.id === selectedCustomer.id) {
              return {
                ...c,
                totalSpent: c.totalSpent + grandTotal,
                totalVisits: c.totalVisits + 1,
                lastVisit: 'Today',
                // If gift was claimed, customer voucher points reset to 0 so they start from 0!
                loyaltyPoints: isGiftClaimed ? 0 : c.loyaltyPoints + Math.floor(grandTotal / 50),
              }
            }
            return c
          })
        }

        // 5. Update gift schemes stock if a scheme gift was claimed
        const updatedGiftSchemes = state.giftSchemes.map((scheme) => {
          const isThisClaimed = (
            state.claimedGift?.id === scheme.id ||
            activeCart.some((i) => i.product.id === `gift-${scheme.id}` || i.product.name.includes(scheme.giftName)) ||
            payment.giftAllocated?.includes(scheme.giftName)
          )
          if (isThisClaimed) {
            return { ...scheme, stock: Math.max(0, scheme.stock - 1) }
          }
          return scheme
        })

        // 6. Update cashier totals
        const updatedStaff = state.staff.map((s) => {
          if (s.id === currentCashier.id) {
            return {
              ...s,
              todaySales: s.todaySales + grandTotal,
              todayBills: s.todayBills + 1,
            }
          }
          return s
        })

        set({
          sales: [newSale, ...state.sales],
          products: updatedProducts,
          customers: updatedCustomers,
          staff: updatedStaff,
          giftSchemes: updatedGiftSchemes,
          stockMovements: [...movements, ...state.stockMovements],
          activeCart: [],
          selectedCustomer: null,
          billDiscountPercent: 0,
          claimedGift: null,
          voucherDiscountAmount: 0,
        })

        // Commit transaction to Neon PostgreSQL backend in background (unless already atomically persisted by /api/coupons/checkout)
        if (!payment.couponOverride?.serverPersisted) {
          dbService.saveSale(newSale).catch((err) => console.warn('Neon DB sale sync error:', err))
          for (const p of updatedProducts) {
            if (activeCart.some((ci) => ci.product.id === p.id)) {
              dbService.saveProduct(p).catch(console.warn)
            }
          }
          for (const m of movements) {
            dbService.recordStockMovement(m).catch(console.warn)
          }
          if (selectedCustomer) {
            const matchedCust = updatedCustomers.find((c) => c.id === selectedCustomer.id)
            if (matchedCust) dbService.saveCustomer(matchedCust).catch(console.warn)
          }
        }

        return newSale
      },

      // Returns & Exchanges
      processReturn: (returnData) => {
        const returnNumber = `RET-${String(get().returns.length + 101).padStart(4, '0')}`
        const newReturn: ReturnRecord = {
          ...returnData,
          id: `ret-${Date.now()}`,
          returnNo: returnNumber,
          date: returnData.date || new Date().toLocaleString('en-IN'),
        }

        set((s) => {
          const updatedProducts = s.products.map((prod) => {
            const retItems = returnData.returnedItems.filter(
              (i) => i.productId === prod.id && (i.condition === 'Available' || i.condition === 'Resellable')
            )
            if (retItems.length === 0) return prod

            const totalRestock = retItems.reduce((acc, i) => acc + i.qty, 0)
            let updatedVariants = prod.variants

            if (prod.hasSeparateSizeStock && prod.variants) {
              updatedVariants = prod.variants.map((v) => {
                const matchRet = retItems.find((i) => i.variantSize === v.size)
                if (matchRet) {
                  return { ...v, currentStock: v.currentStock + matchRet.qty }
                }
                return v
              })
            }

            return {
              ...prod,
              currentStock: prod.currentStock + totalRestock,
              variants: updatedVariants,
            }
          })

          const returnMovements: StockMovement[] = returnData.returnedItems.map((item) => ({
            id: `sm-${Date.now()}-${item.productId}`,
            productId: item.productId,
            productName: item.productName,
            variantSize: item.variantSize,
            type: (item.condition === 'Available' || item.condition === 'Resellable') ? 'RETURN' : 'ADJUSTMENT_SUB',
            quantity: (item.condition === 'Available' || item.condition === 'Resellable') ? item.qty : 0,
            previousStock: s.products.find((p) => p.id === item.productId)?.currentStock || 0,
            newStock: (s.products.find((p) => p.id === item.productId)?.currentStock || 0) + ((item.condition === 'Available' || item.condition === 'Resellable') ? item.qty : 0),
            reference: returnNumber,
            reason: `Return against ${returnData.originalInvoiceNo} (${returnData.reason}) [${item.condition}]`,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName: returnData.cashierName,
          }))

          const updatedSales = s.sales.map((sale) => {
            if (sale.invoiceNo === returnData.originalInvoiceNo) {
              const totalSoldQty = sale.items.reduce((acc, i) => acc + i.qty, 0)
              const prevReturnedQty = (s.returns || [])
                .filter((r) => r.originalInvoiceNo === sale.invoiceNo)
                .flatMap((r) => r.returnedItems)
                .reduce((acc, i) => acc + i.qty, 0)
              const thisReturnQty = returnData.returnedItems.reduce((acc, i) => acc + i.qty, 0)
              const isAllReturned = (prevReturnedQty + thisReturnQty) >= totalSoldQty

              return {
                ...sale,
                status: isAllReturned ? ('Returned' as const) : ('Partially Returned' as const),
                returnStatus: isAllReturned ? ('Fully Returned' as const) : ('Partially Returned' as const),
                notes: sale.notes
                  ? `${sale.notes} | Returned on ${newReturn.date} via ${returnNumber}`
                  : `Returned on ${newReturn.date} via ${returnNumber}`,
              }
            }
            return sale
          })

          // Update cashier shift if cash refund
          const updatedStaff = s.staff.map((st) => {
            if (st.name === returnData.cashierName && returnData.action === 'Cash Refund') {
              return {
                ...st,
                todaySales: Math.max(0, st.todaySales - returnData.totalRefund),
              }
            }
            return st
          })

          return {
            returns: [newReturn, ...s.returns],
            products: updatedProducts,
            sales: updatedSales,
            staff: updatedStaff,
            stockMovements: [...returnMovements, ...s.stockMovements],
          }
        })

        // Commit return to Neon PostgreSQL backend in background
        dbService.saveReturn(newReturn).catch(console.warn)
        const currentSales = get().sales
        const currentProds = get().products
        const targetSale = currentSales.find((s) => s.invoiceNo === returnData.originalInvoiceNo)
        dbService.updateSaleStatus(
          returnData.originalInvoiceNo,
          targetSale?.status || 'Partially Returned',
          targetSale?.returnStatus || 'Partially Returned'
        ).catch(console.warn)
        for (const p of currentProds) {
          if (returnData.returnedItems.some((ri) => ri.productId === p.id)) {
            dbService.saveProduct(p).catch(console.warn)
          }
        }

        return newReturn
      },

      processExchange: (exchangeData) => {
        const exchangeNumber = `EXC-${String((get().exchanges?.length || 0) + 101).padStart(4, '0')}`
        const newExchange: ExchangeRecord = {
          ...exchangeData,
          id: `exch-${Date.now()}`,
          exchangeNo: exchangeNumber,
          date: exchangeData.date || new Date().toLocaleString('en-IN'),
          status: 'Completed',
        }

        set((s) => {
          const retItem = exchangeData.returnedItem
          const repItem = exchangeData.replacementItem

          // Update product stocks
          const updatedProducts = s.products.map((prod) => {
            let nextProd = { ...prod }

            // Restock returned product if Available
            if (prod.id === retItem.productId && retItem.condition === 'Available') {
              let updatedVariants = prod.variants
              if (prod.hasSeparateSizeStock && prod.variants && retItem.variantSize) {
                updatedVariants = prod.variants.map((v) =>
                  v.size === retItem.variantSize ? { ...v, currentStock: v.currentStock + retItem.qty } : v
                )
              }
              nextProd = {
                ...nextProd,
                currentStock: nextProd.currentStock + retItem.qty,
                variants: updatedVariants,
              }
            }

            // Deduct replacement product
            if (prod.id === repItem.productId) {
              let updatedVariants = nextProd.variants
              if (nextProd.hasSeparateSizeStock && nextProd.variants && repItem.variantSize) {
                updatedVariants = nextProd.variants.map((v) =>
                  v.size === repItem.variantSize ? { ...v, currentStock: Math.max(0, v.currentStock - repItem.qty) } : v
                )
              }
              nextProd = {
                ...nextProd,
                currentStock: Math.max(0, nextProd.currentStock - repItem.qty),
                variants: updatedVariants,
              }
            }

            return nextProd
          })

          // Audit stock movements
          const movements: StockMovement[] = []
          if (retItem.condition === 'Available') {
            movements.push({
              id: `sm-${Date.now()}-ret-${retItem.productId}`,
              productId: retItem.productId,
              productName: retItem.productName,
              variantSize: retItem.variantSize,
              type: 'RETURN',
              quantity: retItem.qty,
              previousStock: s.products.find((p) => p.id === retItem.productId)?.currentStock || 0,
              newStock: (s.products.find((p) => p.id === retItem.productId)?.currentStock || 0) + retItem.qty,
              reference: exchangeNumber,
              reason: `Exchange return against ${exchangeData.originalInvoiceNo} (${retItem.reason})`,
              timestamp: new Date().toLocaleString('en-IN'),
              staffName: exchangeData.cashierName,
            })
          }
          movements.push({
            id: `sm-${Date.now()}-rep-${repItem.productId}`,
            productId: repItem.productId,
            productName: repItem.productName,
            variantSize: repItem.variantSize,
            type: 'SALE',
            quantity: -repItem.qty,
            previousStock: s.products.find((p) => p.id === repItem.productId)?.currentStock || 0,
            newStock: Math.max(0, (s.products.find((p) => p.id === repItem.productId)?.currentStock || 0) - repItem.qty),
            reference: exchangeNumber,
            reason: `Exchange replacement issued for ${exchangeData.originalInvoiceNo}`,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName: exchangeData.cashierName,
          })

          // Update original sale status
          const updatedSales = s.sales.map((sale) => {
            if (sale.invoiceNo === exchangeData.originalInvoiceNo) {
              return {
                ...sale,
                status: 'Partially Returned' as const,
                returnStatus: 'Partially Returned' as const,
                notes: sale.notes
                  ? `${sale.notes} | Exchanged on ${newExchange.date} via ${exchangeNumber}`
                  : `Exchanged on ${newExchange.date} via ${exchangeNumber}`,
              }
            }
            return sale
          })

          // Update cashier shift if additional cash collected or cash refunded
          const updatedStaff = s.staff.map((st) => {
            if (st.name === exchangeData.cashierName && exchangeData.paymentMethod === 'Cash') {
              return {
                ...st,
                todaySales: Math.max(0, st.todaySales + exchangeData.priceDifference),
              }
            }
            return st
          })

          return {
            exchanges: [newExchange, ...(s.exchanges || [])],
            products: updatedProducts,
            sales: updatedSales,
            staff: updatedStaff,
            stockMovements: [...movements, ...s.stockMovements],
          }
        })

        // Commit exchange to Neon PostgreSQL backend in background
        dbService.saveExchange(newExchange).catch(console.warn)
        const currentProducts = get().products
        for (const p of currentProducts) {
          if (p.id === exchangeData.returnedItem.productId || p.id === exchangeData.replacementItem.productId) {
            dbService.saveProduct(p).catch(console.warn)
          }
        }

        return newExchange
      },

      cancelSale: (invoiceNo, reason) => {
        set((s) => {
          const targetSale = s.sales.find((sale) => sale.invoiceNo === invoiceNo)
          if (!targetSale) return s

          // Restock items from cancelled sale
          const updatedProducts = s.products.map((prod) => {
            const soldItems = targetSale.items.filter((i) => i.productId === prod.id)
            if (soldItems.length === 0) return prod
            const totalQty = soldItems.reduce((acc, i) => acc + i.qty, 0)
            let updatedVariants = prod.variants
            if (prod.hasSeparateSizeStock && prod.variants) {
              updatedVariants = prod.variants.map((v) => {
                const matched = soldItems.find((i) => i.variantSize === v.size)
                return matched ? { ...v, currentStock: v.currentStock + matched.qty } : v
              })
            }
            return {
              ...prod,
              currentStock: prod.currentStock + totalQty,
              variants: updatedVariants,
            }
          })

          const cancelMovements: StockMovement[] = targetSale.items.map((item) => ({
            id: `sm-${Date.now()}-cnl-${item.productId}`,
            productId: item.productId,
            productName: item.productName,
            variantSize: item.variantSize,
            type: 'ADJUSTMENT_ADD',
            quantity: item.qty,
            previousStock: s.products.find((p) => p.id === item.productId)?.currentStock || 0,
            newStock: (s.products.find((p) => p.id === item.productId)?.currentStock || 0) + item.qty,
            reference: targetSale.invoiceNo,
            reason: `Bill Cancelled: ${reason || 'Customer request'}`,
            timestamp: new Date().toLocaleString('en-IN'),
            staffName: s.currentCashier.name,
          }))

          const updatedSales = s.sales.map((sale) =>
            sale.invoiceNo === invoiceNo
              ? { ...sale, status: 'Cancelled' as const, notes: `${sale.notes || ''} | Cancelled: ${reason || 'Void'}` }
              : sale
          )

          return {
            sales: updatedSales,
            products: updatedProducts,
            stockMovements: [...cancelMovements, ...s.stockMovements],
          }
        })

        // Sync sale cancellation and restocked products to Neon DB
        dbService.updateSaleStatus(invoiceNo, 'Cancelled', 'None').catch(console.warn)
        const currentProducts = get().products
        const target = get().sales.find((sale) => sale.invoiceNo === invoiceNo)
        for (const p of currentProducts) {
          if (target?.items.some((i) => i.productId === p.id)) {
            dbService.saveProduct(p).catch(console.warn)
          }
        }
      },

      // Gift Schemes
      addGiftScheme: (scheme) => {
        set((s) => ({
          giftSchemes: [...s.giftSchemes, { ...scheme, id: `gift-${Date.now()}` }],
        }))
      },

      updateGiftScheme: (id, updates) => {
        set((s) => ({
          giftSchemes: s.giftSchemes.map((g) => (g.id === id ? { ...g, ...updates } : g)),
        }))
      },

      toggleGiftScheme: (id) => {
        set((s) => ({
          giftSchemes: s.giftSchemes.map((g) =>
            g.id === id ? { ...g, active: !g.active } : g
          ),
        }))
      },

      // Staff & Attendance
      toggleStaffAttendance: (staffId) => {
        set((s) => ({
          staff: s.staff.map((st) => {
            if (st.id === staffId) {
              const willCheckIn = !st.todayCheckedIn
              return {
                ...st,
                todayCheckedIn: willCheckIn,
                checkInTime: willCheckIn ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : st.checkInTime,
                checkOutTime: !willCheckIn ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : undefined,
              }
            }
            return st
          }),
        }))
      },

      addStaffMember: (staffData) => {
        const newStaff: StaffMember = {
          ...staffData,
          id: `staff-${Date.now()}`,
          todaySales: 0,
          todayBills: 0,
          todayCheckedIn: false,
        }
        set((s) => ({ staff: [...s.staff, newStaff] }))
      },

      updateStaffMember: (staffId, updates) => {
        set((s) => ({
          staff: s.staff.map((st) => (st.id === staffId ? { ...st, ...updates } : st)),
        }))
      },

      deleteStaffMember: (staffId) => {
        set((s) => ({ staff: s.staff.filter((st) => st.id !== staffId) }))
      },

      setCurrentCashier: (staff) => {
        set({ currentCashier: staff })
      },

      clearAllData: () => {
        set(() => ({
          products: [],
          sales: [],
          heldBills: [],
          activeCart: [],
          stockMovements: [],
          returns: [],
          exchanges: [],
          purchases: [],
        }))
      },

      restoreBackup: (backupState) => {
        set(() => ({
          ...backupState,
        }))
      },

      // Settings
      updateSettings: (updates) => {
        set((s) => ({
          settings: { ...s.settings, ...updates },
        }))
      },

      // Full Cloud Database Sync
      syncWithCloudDatabase: async () => {
        try {
          const res = await dbService.syncAllFromCloud()
          if (res.success && res.data) {
            set((s) => ({
              products: res.data.products.length > 0 ? res.data.products : s.products,
              categories: res.data.categories.length > 0 ? res.data.categories : s.categories,
              customers: res.data.customers.length > 0 ? res.data.customers : s.customers,
              vendors: res.data.vendors.length > 0 ? res.data.vendors : s.vendors,
              sales: res.data.sales.length > 0 ? res.data.sales : s.sales,
              returns: res.data.returns.length > 0 ? res.data.returns : s.returns,
              exchanges: res.data.exchanges.length > 0 ? res.data.exchanges : s.exchanges,
              dbStatus: {
                connected: true,
                latencyMs: 38,
                lastSyncedAt: new Date().toLocaleTimeString('en-IN'),
              },
            }))
            return {
              success: true,
              message: `Synchronized ${res.counts.products || 0} products & ${res.counts.sales || 0} sales with Neon PostgreSQL.`,
            }
          }
          return { success: false, message: 'Could not connect to Neon PostgreSQL. Running in offline store mode.' }
        } catch (err: any) {
          return { success: false, message: err?.message || 'Database sync error' }
        }
      },
    }),
    {
      name: 'sis-qube-pos-store',
      onRehydrateStorage: () => (state) => {
        if (!state) return
        if (
          state.settings?.storeName &&
          /sis qube|alan men|alan clothing|alan menswear/i.test(state.settings.storeName)
        ) {
          state.settings.storeName = 'ALAN'
        }
        if (
          state.settings?.brandNameOnLabels &&
          /sis qube|alan men|alan clothing|alan menswear/i.test(state.settings.brandNameOnLabels)
        ) {
          state.settings.brandNameOnLabels = 'ALAN'
        }
        if (
          state.settings?.receiptFooter &&
          /sis qube|alan men|alan clothing|alan menswear/i.test(state.settings.receiptFooter)
        ) {
          state.settings.receiptFooter = 'Thank you for shopping at ALAN! Exchange valid within 3 Days from Billing Date.'
        }
        if (state.settings && !state.settings.merchantUpiName) {
          state.settings.merchantUpiName = 'ALAN'
        }
        if (state.settings && state.settings.requireOwnerAuthForDiscountAbove === undefined) {
          state.settings.requireOwnerAuthForDiscountAbove = 20
        }
        if (Array.isArray(state.staff)) {
          state.staff = state.staff.map((st) => ({
            ...st,
            email: st.email?.includes('sisqube.com')
              ? st.email.replace('sisqube.com', 'alanmenswear.com')
              : st.email,
          }))
        }
      },
    }
  )
)
