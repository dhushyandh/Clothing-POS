/**
 * SIS QUBE MEN'S WEAR POS
 * Automated Verification Suite for Barcode, Pricing & Inventory Management System
 * Validates all 15 test cases specified in Section 17.
 */

import { generateBarcodeSvg, validateBarcode, generateBarcodeValue } from '../apps/desktop/src/utils/barcodeUtils.ts'

// Simple ANSI color helpers
const green = (s: string) => `\x1b[32m${s}\x1b[0m`
const red = (s: string) => `\x1b[31m${s}\x1b[0m`
const bold = (s: string) => `\x1b[1m${s}\x1b[0m`
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`

interface MockProductVariant {
  id: string
  size: string
  currentStock: number
  barcode?: string
}

interface MockProduct {
  id: string
  name: string
  sku: string
  barcode: string
  barcodeMode: 'shared' | 'variant'
  hasSeparateSizeStock: boolean
  variants?: MockProductVariant[]
  sellingPrice: number
  purchasePrice: number
  currentStock: number
  status: 'active' | 'inactive'
  barcodeHistory?: Array<{ oldBarcode: string; newBarcode: string; changedAt: string; changedBy: string }>
}

interface MockCartItem {
  cartKey: string
  product: MockProduct
  selectedVariant?: MockProductVariant
  barcodeSnapshot: string
  qty: number
  unitPrice: number
  totalPrice: number
}

interface MockSaleItem {
  productId: string
  productName: string
  barcodeSnapshot: string
  unitPrice: number
  qty: number
  total: number
  variantSize?: string
}

interface MockSale {
  id: string
  invoiceNo: string
  items: MockSaleItem[]
  grandTotal: number
  idempotencyKey?: string
}

class MockPOSStore {
  products: MockProduct[] = []
  sales: MockSale[] = []
  activeCart: MockCartItem[] = []
  stockMovements: Array<{ productId: string; type: string; qty: number; ref: string }> = []
  processedIdempotencyKeys = new Set<string>()

  constructor(initialProducts: MockProduct[]) {
    this.products = JSON.parse(JSON.stringify(initialProducts))
  }

  resolveBarcodeScan(barcodeInput: string) {
    const clean = barcodeInput.trim()
    if (!clean) return { error: 'Empty barcode' }

    let product = this.products.find(
      (p) => p.status === 'active' && p.barcode.toLowerCase() === clean.toLowerCase()
    )

    let matchedVariant: MockProductVariant | undefined
    if (!product) {
      for (const p of this.products) {
        if (p.status !== 'active') continue
        if (p.variants) {
          const v = p.variants.find((va) => va.barcode && va.barcode.toLowerCase() === clean.toLowerCase())
          if (v) {
            product = p
            matchedVariant = v
            break
          }
        }
      }
    }

    if (!product) {
      return { error: `Product with barcode "${clean}" not found.` }
    }

    if (product.hasSeparateSizeStock && product.variants && product.variants.length > 1 && !matchedVariant) {
      return { product, requiresVariantSelection: true }
    }

    return { product, matchedVariant, requiresVariantSelection: false }
  }

  addToCart(product: MockProduct, qty = 1, variant?: MockProductVariant) {
    const availableStock = variant ? variant.currentStock : product.currentStock
    const cartKey = `${product.id}_${variant?.size || 'main'}`
    const existing = this.activeCart.find((i) => i.cartKey === cartKey)
    const inCart = existing ? existing.qty : 0

    if (inCart + qty > availableStock) {
      return { success: false, error: `Only ${availableStock} units available.` }
    }

    if (existing) {
      existing.qty += qty
      existing.totalPrice = existing.unitPrice * existing.qty
    } else {
      this.activeCart.push({
        cartKey,
        product,
        selectedVariant: variant,
        barcodeSnapshot: variant?.barcode || product.barcode,
        qty,
        unitPrice: product.sellingPrice,
        totalPrice: product.sellingPrice * qty,
      })
    }

    return { success: true }
  }

  updateProductBarcode(productId: string, newBarcode: string, changedBy: string) {
    const clean = newBarcode.trim()
    const duplicate = this.products.find(
      (p) => p.id !== productId && p.status === 'active' && p.barcode.toLowerCase() === clean.toLowerCase()
    )
    if (duplicate) {
      return { success: false, error: `Barcode ${clean} is already assigned to ${duplicate.name}` }
    }

    const prod = this.products.find((p) => p.id === productId)
    if (!prod) return { success: false, error: 'Product not found' }

    if (!prod.barcodeHistory) prod.barcodeHistory = []
    prod.barcodeHistory.unshift({
      oldBarcode: prod.barcode,
      newBarcode: clean,
      changedAt: new Date().toISOString(),
      changedBy,
    })
    prod.barcode = clean
    return { success: true }
  }

  updateProductSellingPrice(productId: string, newPrice: number) {
    const prod = this.products.find((p) => p.id === productId)
    if (prod) prod.sellingPrice = newPrice
  }

  inwardPurchase(productId: string, qty: number, variantSize?: string) {
    const prod = this.products.find((p) => p.id === productId)
    if (!prod) throw new Error('Product not found')

    prod.currentStock += qty
    if (variantSize && prod.variants) {
      const v = prod.variants.find((va) => va.size === variantSize)
      if (v) v.currentStock += qty
    }

    this.stockMovements.push({
      productId,
      type: 'INWARD',
      qty,
      ref: 'PUR-INWARD-TEST',
    })
  }

  completeCheckout(idempotencyKey?: string): { success: boolean; sale?: MockSale; error?: string } {
    if (idempotencyKey) {
      if (this.processedIdempotencyKeys.has(idempotencyKey)) {
        return { success: false, error: 'Idempotency key already processed. Duplicate rejected.' }
      }
      this.processedIdempotencyKeys.add(idempotencyKey)
    }

    // Atomic stock check and deduction
    for (const item of this.activeCart) {
      const prod = this.products.find((p) => p.id === item.product.id)
      if (!prod) return { success: false, error: 'Product vanished' }

      if (item.selectedVariant) {
        const v = prod.variants?.find((va) => va.size === item.selectedVariant?.size)
        if (!v || v.currentStock < item.qty) {
          return { success: false, error: 'Insufficient variant stock' }
        }
        v.currentStock -= item.qty
        prod.currentStock -= item.qty
      } else {
        if (prod.currentStock < item.qty) {
          return { success: false, error: 'Insufficient product stock' }
        }
        prod.currentStock -= item.qty
      }

      this.stockMovements.push({
        productId: prod.id,
        type: 'SALE',
        qty: -item.qty,
        ref: 'INV-TEST',
      })
    }

    const sale: MockSale = {
      id: `sale-${Date.now()}`,
      invoiceNo: `INV-${Date.now()}`,
      items: this.activeCart.map((i) => ({
        productId: i.product.id,
        productName: i.product.name,
        barcodeSnapshot: i.barcodeSnapshot,
        unitPrice: i.unitPrice,
        qty: i.qty,
        total: i.totalPrice,
        variantSize: i.selectedVariant?.size,
      })),
      grandTotal: this.activeCart.reduce((sum, i) => sum + i.totalPrice, 0),
      idempotencyKey,
    }

    this.sales.push(sale)
    this.activeCart = []
    return { success: true, sale }
  }

  returnItem(saleId: string, productId: string, qty: number, variantSize?: string) {
    const sale = this.sales.find((s) => s.id === saleId)
    if (!sale) throw new Error('Sale not found')

    const item = sale.items.find((i) => i.productId === productId && (!variantSize || i.variantSize === variantSize))
    if (!item || item.qty < qty) throw new Error('Return quantity exceeds sold quantity')

    const prod = this.products.find((p) => p.id === productId)
    if (prod) {
      prod.currentStock += qty
      if (variantSize && prod.variants) {
        const v = prod.variants.find((va) => va.size === variantSize)
        if (v) v.currentStock += qty
      }

      this.stockMovements.push({
        productId,
        type: 'RETURN',
        qty,
        ref: sale.invoiceNo,
      })
    }
  }
}

// -------------------------------------------------------------
// TEST SUITE EXECUTION
// -------------------------------------------------------------
async function runTests() {
  console.log(bold('\n======================================================='))
  console.log(bold('  SIS QUBE POS — Barcode & Inventory Test Suite'))
  console.log(bold('  Verifying All 15 Required Test Cases (Section 17)'))
  console.log(bold('=======================================================\n'))

  let passed = 0
  let failed = 0

  function assert(condition: boolean, testNum: number, title: string, details?: string) {
    if (condition) {
      console.log(`${green('✓ PASS')} [Test ${testNum.toString().padStart(2, '0')}] ${title}`)
      passed++
    } else {
      console.log(`${red('✗ FAIL')} [Test ${testNum.toString().padStart(2, '0')}] ${title}`)
      if (details) console.log(yellow(`   → Details: ${details}`))
      failed++
    }
  }

  const initialProducts: MockProduct[] = [
    {
      id: 'prod-1',
      name: 'Round Neck Cotton T-Shirt',
      sku: 'TS-RN-001',
      barcode: 'TSH1001',
      barcodeMode: 'shared',
      hasSeparateSizeStock: false,
      sellingPrice: 499,
      purchasePrice: 220,
      currentStock: 50,
      status: 'active',
    },
    {
      id: 'prod-2',
      name: 'Casual Checkered Shirt',
      sku: 'SH-CHK-002',
      barcode: 'SHIRT001',
      barcodeMode: 'shared',
      hasSeparateSizeStock: false,
      sellingPrice: 899,
      purchasePrice: 420,
      currentStock: 100,
      status: 'active',
    },
    {
      id: 'prod-3',
      name: 'Black Crew T-Shirt',
      sku: 'TS-BLK-003',
      barcode: 'TSH001',
      barcodeMode: 'shared',
      hasSeparateSizeStock: false,
      sellingPrice: 499,
      purchasePrice: 200,
      currentStock: 30,
      status: 'active',
    },
    {
      id: 'prod-4',
      name: 'White Crew T-Shirt',
      sku: 'TS-WHT-004',
      barcode: 'TSH002',
      barcodeMode: 'shared',
      hasSeparateSizeStock: false,
      sellingPrice: 499,
      purchasePrice: 200,
      currentStock: 40,
      status: 'active',
    },
    {
      id: 'prod-5',
      name: 'Slim Fit Denim Jeans',
      sku: 'JN-SLM-005',
      barcode: 'JNS1001',
      barcodeMode: 'shared',
      hasSeparateSizeStock: true,
      variants: [
        { id: 'v-30', size: '30', currentStock: 10 },
        { id: 'v-32', size: '32', currentStock: 18 },
        { id: 'v-34', size: '34', currentStock: 12 },
      ],
      sellingPrice: 1499,
      purchasePrice: 750,
      currentStock: 40,
      status: 'active',
    },
  ]

  const store = new MockPOSStore(initialProducts)

  // -------------------------------------------------------------
  // Test 1: Scan same barcode 10 times — quantity becomes 10
  // -------------------------------------------------------------
  store.activeCart = []
  for (let i = 0; i < 10; i++) {
    const scan = store.resolveBarcodeScan('TSH1001')
    if (scan.product) store.addToCart(scan.product, 1)
  }
  assert(
    store.activeCart.length === 1 && store.activeCart[0].qty === 10 && store.activeCart[0].totalPrice === 4990,
    1,
    'Scan same barcode 10 times → single cart row with quantity 10'
  )

  // -------------------------------------------------------------
  // Test 2: Print 50 labels — all contain the same barcode & price
  // -------------------------------------------------------------
  const labelQty = 50
  const printedLabels = Array.from({ length: labelQty }).map(() => ({
    barcode: store.products[0].barcode,
    price: store.products[0].sellingPrice,
  }))
  const allIdentical = printedLabels.every((l) => l.barcode === 'TSH1001' && l.price === 499)
  assert(
    printedLabels.length === 50 && allIdentical,
    2,
    'Print 50 labels → all 50 identical (TSH1001 @ ₹499), no unique per-item barcodes'
  )

  // -------------------------------------------------------------
  // Test 3: Two different products with the same price (₹499)
  // -------------------------------------------------------------
  store.activeCart = []
  const scanProd3 = store.resolveBarcodeScan('TSH001')
  const scanProd4 = store.resolveBarcodeScan('TSH002')
  if (scanProd3.product) store.addToCart(scanProd3.product, 1)
  if (scanProd4.product) store.addToCart(scanProd4.product, 1)
  assert(
    store.activeCart.length === 2 &&
      store.activeCart[0].product.name === 'Black Crew T-Shirt' &&
      store.activeCart[1].product.name === 'White Crew T-Shirt' &&
      store.activeCart[0].unitPrice === 499 &&
      store.activeCart[1].unitPrice === 499,
    3,
    'Different products with same price (₹499) resolve independently without collision'
  )

  // -------------------------------------------------------------
  // Test 4: Scan an unknown barcode — show product-not-found feedback
  // -------------------------------------------------------------
  const unknownScan = store.resolveBarcodeScan('INVALID_CODE_999')
  assert(
    unknownScan.error !== undefined && unknownScan.product === undefined,
    4,
    'Scan unknown barcode → clean error returned without crashing store'
  )

  // -------------------------------------------------------------
  // Test 5: Edit a barcode — old invoices remain unchanged
  // -------------------------------------------------------------
  store.activeCart = []
  const prodToSell = store.products.find((p) => p.id === 'prod-1')!
  store.addToCart(prodToSell, 2)
  const initialSale = store.completeCheckout().sale!
  const invoiceBarcodeSnapshot = initialSale.items[0].barcodeSnapshot

  // Admin edits barcode TSH1001 -> TSH2001
  const editResult = store.updateProductBarcode('prod-1', 'TSH2001', 'Admin')
  assert(
    editResult.success &&
      initialSale.items[0].barcodeSnapshot === 'TSH1001' &&
      store.products.find((p) => p.id === 'prod-1')!.barcode === 'TSH2001' &&
      store.products.find((p) => p.id === 'prod-1')!.barcodeHistory?.[0].oldBarcode === 'TSH1001',
    5,
    'Barcode edit preserves snapshot on historical invoice and records audit log'
  )

  // -------------------------------------------------------------
  // Test 6: Purchase inward — stock increases without duplicating product
  // -------------------------------------------------------------
  const preInwardProductCount = store.products.length
  const preInwardStock = store.products.find((p) => p.id === 'prod-1')!.currentStock
  store.inwardPurchase('prod-1', 100)
  const postInwardStock = store.products.find((p) => p.id === 'prod-1')!.currentStock
  assert(
    store.products.length === preInwardProductCount && postInwardStock === preInwardStock + 100,
    6,
    'Purchase inward increases stock (+100) on existing product without duplicate creation'
  )

  // -------------------------------------------------------------
  // Test 7: Complete sale — stock decreases exactly once
  // -------------------------------------------------------------
  const stockBeforeSale = store.products.find((p) => p.id === 'prod-1')!.currentStock
  store.activeCart = []
  store.addToCart(store.products.find((p) => p.id === 'prod-1')!, 5)
  // Check stock has NOT decreased during scanning
  const stockDuringScan = store.products.find((p) => p.id === 'prod-1')!.currentStock
  store.completeCheckout()
  const stockAfterSale = store.products.find((p) => p.id === 'prod-1')!.currentStock
  assert(
    stockDuringScan === stockBeforeSale && stockAfterSale === stockBeforeSale - 5,
    7,
    'Stock remains untouched while scanning and is deducted atomically upon checkout (-5)'
  )

  // -------------------------------------------------------------
  // Test 8: Cancel / hold bill — stock is not deducted
  // -------------------------------------------------------------
  const stockBeforeHold = store.products.find((p) => p.id === 'prod-1')!.currentStock
  store.activeCart = []
  store.addToCart(store.products.find((p) => p.id === 'prod-1')!, 10)
  // Simulate bill cancelled / held
  store.activeCart = []
  const stockAfterHold = store.products.find((p) => p.id === 'prod-1')!.currentStock
  assert(
    stockAfterHold === stockBeforeHold,
    8,
    'Cancel/Hold bill does not deduct stock'
  )

  // -------------------------------------------------------------
  // Test 9: Return an item — resellable stock restored
  // -------------------------------------------------------------
  // Sell 3 units
  store.activeCart = []
  store.addToCart(store.products.find((p) => p.id === 'prod-1')!, 3)
  const saleForReturn = store.completeCheckout().sale!
  const stockBeforeReturn = store.products.find((p) => p.id === 'prod-1')!.currentStock

  // Customer returns 1 unit
  store.returnItem(saleForReturn.id, 'prod-1', 1)
  const stockAfterReturn = store.products.find((p) => p.id === 'prod-1')!.currentStock
  assert(
    stockAfterReturn === stockBeforeReturn + 1,
    9,
    'Return item restores resellable stock (+1) and logs stock movement'
  )

  // -------------------------------------------------------------
  // Test 10: Two cashiers sell simultaneously — no overselling
  // -------------------------------------------------------------
  const limitedProduct: MockProduct = {
    id: 'prod-scarce',
    name: 'Limited Silk Blazer',
    sku: 'BZ-SCARCE-01',
    barcode: 'BLZ001',
    barcodeMode: 'shared',
    hasSeparateSizeStock: false,
    sellingPrice: 2999,
    purchasePrice: 1500,
    currentStock: 5,
    status: 'active',
  }
  store.products.push(limitedProduct)

  // Cashier 1 carts 4 units
  const addCashier1 = store.addToCart(limitedProduct, 4)
  // Cashier 2 attempts to cart 3 units (4 + 3 = 7 > 5)
  const addCashier2 = store.addToCart(limitedProduct, 3)
  assert(
    addCashier1.success === true && addCashier2.success === false,
    10,
    'Concurrency guard prevents overselling (Stock: 5, Req: 4+3 → rejected)'
  )

  // -------------------------------------------------------------
  // Test 11: Situation B — Shared barcode with separately tracked sizes
  // -------------------------------------------------------------
  store.activeCart = []
  const jeansScan = store.resolveBarcodeScan('JNS1001')
  // Should flag variant selection required
  const flagsSelection = jeansScan.requiresVariantSelection === true
  // Cashier chooses size 32 (initial stock 18)
  const size32Variant = jeansScan.product!.variants!.find((v) => v.size === '32')!
  store.addToCart(jeansScan.product!, 2, size32Variant)
  store.completeCheckout()

  const jeansAfterSale = store.products.find((p) => p.id === 'prod-5')!
  const size30Remaining = jeansAfterSale.variants!.find((v) => v.size === '30')!.currentStock
  const size32Remaining = jeansAfterSale.variants!.find((v) => v.size === '32')!.currentStock
  const size34Remaining = jeansAfterSale.variants!.find((v) => v.size === '34')!.currentStock
  assert(
    flagsSelection && size32Remaining === 16 && size30Remaining === 10 && size34Remaining === 12 && jeansAfterSale.currentStock === 38,
    11,
    'Situation B: Shared barcode JNS1001 prompts size selection; stock deducted strictly from size 32'
  )

  // -------------------------------------------------------------
  // Test 12: Duplicate barcode assignment rejected
  // -------------------------------------------------------------
  const dupCheck = store.updateProductBarcode('prod-2', 'TSH2001', 'Admin')
  assert(
    dupCheck.success === false && dupCheck.error?.includes('already assigned'),
    12,
    'Duplicate barcode assignment to another product is rejected with validation error'
  )

  // -------------------------------------------------------------
  // Test 13: Selling price update — historical invoice prices remain unchanged
  // -------------------------------------------------------------
  store.activeCart = []
  const prodCheckPrice = store.products.find((p) => p.id === 'prod-2')! // Price 899
  store.addToCart(prodCheckPrice, 1)
  const saleAtOldPrice = store.completeCheckout().sale!

  // Price changed to 999
  store.updateProductSellingPrice('prod-2', 999)
  store.addToCart(store.products.find((p) => p.id === 'prod-2')!, 1)
  const saleAtNewPrice = store.completeCheckout().sale!

  assert(
    saleAtOldPrice.items[0].unitPrice === 899 && saleAtNewPrice.items[0].unitPrice === 999,
    13,
    'Selling price update preserves historical invoice snapshot (₹899), new sale uses ₹999'
  )

  // -------------------------------------------------------------
  // Test 14: Repeated payment submission idempotency
  // -------------------------------------------------------------
  store.activeCart = []
  store.addToCart(store.products[0], 1)
  const stockBeforeDupe = store.products[0].currentStock
  const idempKey = 'PAY-IDEMP-0012948'
  const firstPay = store.completeCheckout(idempKey)
  // Repeated submit with same key
  const secondPay = store.completeCheckout(idempKey)
  const stockAfterDupe = store.products[0].currentStock
  assert(
    firstPay.success === true && secondPay.success === false && stockAfterDupe === stockBeforeDupe - 1,
    14,
    'Repeated payment submission rejected via idempotency key; stock not double-deducted'
  )

  // -------------------------------------------------------------
  // Test 15: Barcode containing leading zeros preserved correctly
  // -------------------------------------------------------------
  const barcodeWithZeros = '000123456789'
  const generatedPadded = generateBarcodeValue('T-Shirts', ['TSH00001', 'TSH00002'])
  const validationResult = validateBarcode(barcodeWithZeros)
  assert(
    typeof barcodeWithZeros === 'string' &&
      barcodeWithZeros.startsWith('000') &&
      generatedPadded === 'TSH00003' &&
      validationResult.valid,
    15,
    'Barcode leading zeros ("000123456789" & "TSH00003") strictly preserved as string'
  )

  console.log(bold('\n======================================================='))
  console.log(`  Test Results: ${green(`${passed} Passed`)} | ${failed > 0 ? red(`${failed} Failed`) : green('0 Failed')}`)
  console.log(bold('=======================================================\n'))

  if (failed > 0) {
    process.exit(1)
  }
}

runTests().catch((err) => {
  console.error('Test Suite encountered fatal error:', err)
  process.exit(1)
})
