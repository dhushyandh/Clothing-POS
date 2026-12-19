import React, { useState, useMemo } from 'react'
import {
  RotateCcw,
  Search,
  CheckCircle2,
  AlertCircle,
  FileText,
  DollarSign,
  ArrowRight,
  X,
  Package,
  Layers,
  Sparkles,
  Barcode,
  History,
  Coins,
  ArrowLeftRight,
  Plus,
  Minus,
  Check,
  Printer,
  ChevronDown,
} from 'lucide-react'
import { usePosStore, Sale, SaleItem, Product, ReturnRecord, ExchangeRecord } from '../stores/posStore'
import { SalesBillingHistoryPage } from './SalesBillingHistoryPage'
import { generateReturnSlipHtml, generateExchangeSlipHtml } from '../utils/receiptGenerator'
import { toast } from 'sonner'

// Import garment asset images
import shirtImg from '../assets/prod-shirt.png'
import trousersImg from '../assets/prod-trousers.png'
import tshirtImg from '../assets/prod-tshirt.png'
import poloImg from '../assets/prod-polo.png'
import jeansImg from '../assets/prod-jeans.png'

type PageViewMode = 'sales-history' | 'returns-exchanges'
type ActiveTab = 'process' | 'return-history' | 'exchange-history'
type StockDisposition = 'Available' | 'Damaged' | 'Hold'
type RefundMethod = 'Cash' | 'UPI' | 'Original Payment' | 'Store Credit'

export const ReturnsPage: React.FC = () => {
  const {
    sales,
    products,
    returns,
    exchanges,
    currentCashier,
    processReturn,
    processExchange,
  } = usePosStore()

  // Top level view mode: 'sales-history' or 'returns-exchanges'
  // Defaults to 'sales-history' matching Mockup 1 when opening from Sidebar!
  const [viewMode, setViewMode] = useState<PageViewMode>('sales-history')
  const [activeTab, setActiveTab] = useState<ActiveTab>('process')

  // Selected invoice for Return/Exchange
  const [selectedInvoiceNo, setSelectedInvoiceNo] = useState<string>('INV-2026-001244')
  const [invoiceSearchInput, setInvoiceSearchInput] = useState('')

  // Active Sale object
  const activeSale = useMemo(() => {
    return sales.find((s) => s.invoiceNo.toUpperCase() === selectedInvoiceNo.toUpperCase()) || sales[1] || null
  }, [sales, selectedInvoiceNo])

  // Selected item index in the activeSale.items
  const [selectedItemIndex, setSelectedItemIndex] = useState<number>(0)
  const selectedSaleItem: SaleItem | undefined = activeSale?.items[selectedItemIndex]

  // Stepper Return Quantity (default 1)
  const [returnQty, setReturnQty] = useState<number>(1)

  // Reason
  const [returnReason, setReturnReason] = useState<string>('Wrong Size / Garment Exchange')

  // Stock Disposition: Available (Back in stock) | Damaged (Not for sale) | Hold (For inspection)
  const [stockDisposition, setStockDisposition] = useState<StockDisposition>('Available')

  // Refund Method
  const [refundMethod, setRefundMethod] = useState<RefundMethod>('Cash')

  // Workflow mode: 'exchange' vs 'refund'
  const [workflowMode, setWorkflowMode] = useState<'exchange' | 'refund'>('exchange')

  // Replacement product search & selected product
  const [replacementSearch, setReplacementSearch] = useState('')
  const [selectedReplacement, setSelectedReplacement] = useState<{
    productId: string
    productName: string
    size: string
    color: string
    sku: string
    price: number
    stock: number
  } | null>({
    productId: 'prod-sh-ox-1156',
    productName: 'Classic Oxford Shirt',
    size: 'L',
    color: 'Sky Blue',
    sku: 'SQ-SH-OX-1156',
    price: 1490,
    stock: 24,
  })

  // Receipt preview for return / exchange
  const [receiptHtmlToPrint, setReceiptHtmlToPrint] = useState<string | null>(null)

  // When an invoice is chosen from Sales History:
  const handleNavigateFromHistory = (sale: Sale) => {
    setSelectedInvoiceNo(sale.invoiceNo)
    setSelectedItemIndex(0)
    setReturnQty(1)
    setViewMode('returns-exchanges')
    setActiveTab('process')
  }

  // Calculate maximum allowed return qty for selected item
  const maxReturnQty = useMemo(() => {
    if (!selectedSaleItem) return 1
    // In our sales data, default to sold qty
    return selectedSaleItem.qty || 1
  }, [selectedSaleItem])

  // Real-time financial calculations
  const originalItemTotal = useMemo(() => {
    if (!selectedSaleItem) return 1290
    return selectedSaleItem.price * returnQty
  }, [selectedSaleItem, returnQty])

  const replacementItemTotal = useMemo(() => {
    if (workflowMode !== 'exchange' || !selectedReplacement) return 0
    return selectedReplacement.price * 1 // 1 pc exchange
  }, [workflowMode, selectedReplacement])

  // Price Difference: Replacement - Original
  // Positive: To Collect; Negative: Refund Due; 0: Even
  const priceDifference = useMemo(() => {
    if (workflowMode !== 'exchange') return 0
    return replacementItemTotal - originalItemTotal
  }, [workflowMode, replacementItemTotal, originalItemTotal])

  // Eligible replacement products suggestions
  const replacementSuggestions = useMemo(() => {
    if (!replacementSearch.trim()) return []
    const q = replacementSearch.toLowerCase()
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.color?.toLowerCase().includes(q)
    ).slice(0, 5)
  }, [products, replacementSearch])

  // Garment Thumbnail helper
  const getProductImage = (name: string) => {
    const n = name.toLowerCase()
    if (n.includes('trouser') || n.includes('pant')) return trousersImg
    if (n.includes('polo')) return poloImg
    if (n.includes('t-shirt') || n.includes('tee')) return tshirtImg
    if (n.includes('jean')) return jeansImg
    return shirtImg
  }

  // Submission handler
  const handleSubmitTransaction = () => {
    if (!activeSale || !selectedSaleItem) {
      toast.error('Please select an invoice and a garment to return.')
      return
    }

    if (workflowMode === 'exchange') {
      if (!selectedReplacement) {
        toast.error('Please select a replacement garment.')
        return
      }

      try {
        const exchangeRecord = processExchange({
          originalInvoiceNo: activeSale.invoiceNo,
          customerName: activeSale.customerName,
          customerPhone: activeSale.customerPhone,
          returnedItem: {
            productId: selectedSaleItem.productId,
            productName: selectedSaleItem.productName,
            variantSize: selectedSaleItem.variantSize || 'L',
            color: selectedSaleItem.color || 'Navy Blue',
            sku: selectedSaleItem.sku,
            barcode: selectedSaleItem.barcode,
            qty: returnQty,
            unitPrice: selectedSaleItem.price,
            amount: originalItemTotal,
            condition: stockDisposition,
            reason: returnReason,
          },
          replacementItem: {
            productId: selectedReplacement.productId,
            productName: selectedReplacement.productName,
            variantSize: selectedReplacement.size,
            color: selectedReplacement.color,
            sku: selectedReplacement.sku,
            qty: 1,
            unitPrice: selectedReplacement.price,
            amount: replacementItemTotal,
          },
          priceDifference: priceDifference,
          paymentMethod: priceDifference !== 0 ? refundMethod : 'None',
          cashierName: currentCashier?.name || 'Dhushyandh N (Admin)',
        })

        toast.success(`Exchange Processed Successfully! (${exchangeRecord.exchangeNo})`)
        const slip = generateExchangeSlipHtml(exchangeRecord)
        setReceiptHtmlToPrint(slip)
      } catch (err: any) {
        toast.error(err?.message || 'Failed to process exchange.')
      }
    } else {
      // Refund mode
      try {
        const returnRecord = processReturn({
          originalInvoiceNo: activeSale.invoiceNo,
          customerName: activeSale.customerName,
          customerPhone: activeSale.customerPhone,
          returnedItems: [
            {
              productId: selectedSaleItem.productId,
              productName: selectedSaleItem.productName,
              variantSize: selectedSaleItem.variantSize || 'L',
              color: selectedSaleItem.color || 'Navy Blue',
              sku: selectedSaleItem.sku,
              barcode: selectedSaleItem.barcode,
              qty: returnQty,
              refundRate: selectedSaleItem.price,
              totalRefund: originalItemTotal,
              condition: stockDisposition,
            },
          ],
          totalRefund: originalItemTotal,
          action: refundMethod,
          reason: returnReason,
          cashierName: currentCashier?.name || 'Dhushyandh N (Admin)',
          notes: `Returned to ${stockDisposition} inventory state`,
        })

        toast.success(`Refund of ₹${originalItemTotal.toLocaleString('en-IN')} processed successfully!`)
        const slip = generateReturnSlipHtml(returnRecord)
        setReceiptHtmlToPrint(slip)
      } catch (err: any) {
        toast.error(err?.message || 'Failed to process refund.')
      }
    }
  }

  // Print slip helper
  const handlePrintSlip = (html: string) => {
    const printWindow = window.open('', '_blank', 'width=450,height=600')
    if (printWindow) {
      printWindow.document.write(html)
      printWindow.document.close()
      printWindow.focus()
      setTimeout(() => {
        printWindow.print()
      }, 250)
    } else {
      window.print()
    }
  }

  // If viewMode is 'sales-history', render the SalesBillingHistoryPage!
  if (viewMode === 'sales-history') {
    return <SalesBillingHistoryPage onNavigateToReturn={handleNavigateFromHistory} />
  }

  return (
    <div className="min-h-full bg-[#F4F6F8] p-5 space-y-4">
      {/* 1. Page Header matching Mockup 2 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Returns & Exchanges
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Process product returns, refunds, or exchange for another garment
          </p>
        </div>

        {/* Top-Right "View History" Button matching Mockup 2 */}
        <button
          onClick={() => setViewMode('sales-history')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200/90 shadow-xs transition cursor-pointer self-start sm:self-auto"
        >
          <History className="w-4 h-4 text-slate-500" />
          <span>View History</span>
        </button>
      </div>

      {/* 2. Three Tabs: Process Return / Exchange | Return History | Exchange History */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('process')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'process'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <RotateCcw
            className={`w-4 h-4 ${
              activeTab === 'process' ? 'text-[#0A4D3C]' : 'text-slate-400'
            }`}
          />
          <span>Process Return / Exchange</span>
        </button>

        <button
          onClick={() => setActiveTab('return-history')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'return-history'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <FileText
            className={`w-4 h-4 ${
              activeTab === 'return-history' ? 'text-[#0A4D3C]' : 'text-slate-400'
            }`}
          />
          <span>Return History</span>
          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full">
            {returns.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('exchange-history')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === 'exchange-history'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <ArrowLeftRight
            className={`w-4 h-4 ${
              activeTab === 'exchange-history' ? 'text-[#0A4D3C]' : 'text-slate-400'
            }`}
          />
          <span>Exchange History</span>
          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full">
            {exchanges.length}
          </span>
        </button>
      </div>

      {/* 3. TAB 1: Process Return / Exchange (Two Columns Layout) */}
      {activeTab === 'process' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* ================= LEFT COLUMN (7 COLS) ================= */}
          <div className="lg:col-span-7 space-y-4">
            {/* Card 1: Original Invoice Details */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0A4D3C]" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                    Original Invoice Details
                  </h3>
                </div>

                {/* Quick invoice switcher */}
                <div className="relative">
                  <select
                    value={activeSale?.invoiceNo || ''}
                    onChange={(e) => {
                      setSelectedInvoiceNo(e.target.value)
                      setSelectedItemIndex(0)
                      setReturnQty(1)
                    }}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#0A4D3C]"
                  >
                    {sales.map((s) => (
                      <option key={s.id} value={s.invoiceNo}>
                        {s.invoiceNo} — {s.customerName} (₹{s.grandTotal})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeSale ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Invoice No.</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-bold text-slate-800 font-mono text-xs">
                        {activeSale.invoiceNo}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        {activeSale.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Date & Time</span>
                    <span className="font-semibold text-slate-800 mt-0.5 block">
                      {activeSale.date}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Customer</span>
                    <span className="font-semibold text-slate-800 mt-0.5 block">
                      {activeSale.customerName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {activeSale.customerPhone || '-'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Grand Total</span>
                    <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                      ₹{activeSale.grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-slate-400">
                  No invoice selected. Please select an invoice from the dropdown or search.
                </div>
              )}
            </div>

            {/* Card 2: Sold Items Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
              <div className="pb-3 border-b border-slate-100 mb-2">
                <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                  Sold Items <span className="font-normal text-slate-500 text-xs">(Select item to return or exchange)</span>
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 text-[11px] font-medium">
                      <th className="py-2.5 px-2 w-8"></th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3 text-center">Size</th>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3 text-center">Sold Qty</th>
                      <th className="py-2.5 px-3 text-center">Returned</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {activeSale?.items.map((item, idx) => {
                      const isSelected = selectedItemIndex === idx
                      return (
                        <tr
                          key={idx}
                          onClick={() => {
                            setSelectedItemIndex(idx)
                            setReturnQty(1)
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="py-3 px-2 text-center align-middle">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                setSelectedItemIndex(idx)
                                setReturnQty(1)
                              }}
                              className="w-4 h-4 rounded text-[#0A4D3C] focus:ring-[#0A4D3C] accent-[#0A4D3C] cursor-pointer"
                            />
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={getProductImage(item.productName)}
                                alt={item.productName}
                                className="w-9 h-9 rounded-lg object-contain bg-slate-50 border border-slate-200/80 p-0.5"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 leading-tight">
                                  {item.productName}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {item.color || 'Standard'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-3 text-center align-middle font-medium text-slate-700">
                            {item.variantSize || '-'}
                          </td>

                          <td className="py-3 px-3 align-middle">
                            <span className="font-mono text-xs text-[#0A4D3C] font-semibold">
                              {item.sku}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center align-middle font-semibold text-slate-800">
                            {item.qty}
                          </td>

                          <td className="py-3 px-3 text-center align-middle text-slate-500">
                            0
                          </td>

                          <td className="py-3 px-3 text-right align-middle text-slate-700 font-medium">
                            ₹{item.price.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3 px-3 text-right align-middle font-bold text-slate-900">
                            ₹{item.total.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Card 3: Return / Exchange Details */}
            {selectedSaleItem && (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <RotateCcw className="w-4 h-4 text-[#0A4D3C]" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                    Return / Exchange Details
                  </h3>
                </div>

                {/* Selected Item Preview & Qty Stepper */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50/70 rounded-xl border border-slate-200/70">
                  <div className="flex items-center gap-3">
                    <img
                      src={getProductImage(selectedSaleItem.productName)}
                      alt={selectedSaleItem.productName}
                      className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 p-1"
                    />
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                        {selectedSaleItem.productName}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Size: <span className="font-semibold text-slate-700">{selectedSaleItem.variantSize || '-'}</span> | SKU: <span className="font-mono font-semibold text-[#0A4D3C]">{selectedSaleItem.sku}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Sold Qty: <span className="font-semibold text-slate-700">{selectedSaleItem.qty}</span> | Unit Price: <span className="font-semibold text-slate-800">₹{selectedSaleItem.price.toLocaleString('en-IN')}</span>
                      </p>
                    </div>
                  </div>

                  {/* Return Qty Stepper */}
                  <div className="flex flex-col items-end">
                    <span className="text-[11px] font-semibold text-slate-700 mb-1">
                      Return Qty <span className="text-rose-500">*</span>
                    </span>
                    <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                      <button
                        onClick={() => setReturnQty((q) => Math.max(1, q - 1))}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3.5 py-1 font-bold text-xs sm:text-sm text-slate-800 min-w-[28px] text-center">
                        {returnQty}
                      </span>
                      <button
                        onClick={() => setReturnQty((q) => Math.min(maxReturnQty, q + 1))}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      (Max: {maxReturnQty})
                    </span>
                  </div>
                </div>

                {/* Return Reason Dropdown */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Reason for Return / Exchange <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-[#0A4D3C]"
                  >
                    <option value="Wrong Size / Garment Exchange">Wrong Size / Garment Exchange</option>
                    <option value="Wrong Color">Wrong Color</option>
                    <option value="Defective Product / Stitch Damage">Defective Product / Stitch Damage</option>
                    <option value="Customer Changed Mind">Customer Changed Mind</option>
                    <option value="Other">Other Reason</option>
                  </select>
                </div>

                {/* Stock Disposition Pills matching Mockup 2 */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    After Inspection, Returned Garment is <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setStockDisposition('Available')}
                      className={`p-2 rounded-xl border text-center font-semibold transition cursor-pointer flex flex-col items-center justify-center ${
                        stockDisposition === 'Available'
                          ? 'bg-[#0A4D3C] text-white border-[#0A4D3C] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                        Available
                      </span>
                      <span className={`text-[10px] font-normal ${stockDisposition === 'Available' ? 'text-emerald-100' : 'text-slate-400'}`}>
                        (Back in stock)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStockDisposition('Damaged')}
                      className={`p-2 rounded-xl border text-center font-semibold transition cursor-pointer flex flex-col items-center justify-center ${
                        stockDisposition === 'Damaged'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-200" />
                        Damaged
                      </span>
                      <span className={`text-[10px] font-normal ${stockDisposition === 'Damaged' ? 'text-amber-100' : 'text-slate-400'}`}>
                        (Not for sale)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStockDisposition('Hold')}
                      className={`p-2 rounded-xl border text-center font-semibold transition cursor-pointer flex flex-col items-center justify-center ${
                        stockDisposition === 'Hold'
                          ? 'bg-[#C9A45A] text-white border-[#C9A45A] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <History className="w-3.5 h-3.5 text-amber-100" />
                        Hold
                      </span>
                      <span className={`text-[10px] font-normal ${stockDisposition === 'Hold' ? 'text-amber-100' : 'text-slate-400'}`}>
                        (For inspection)
                      </span>
                    </button>
                  </div>
                </div>

                {/* Refund Method Pills matching Mockup 2 */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Refund Method (if refund is applicable) <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {(
                      [
                        { id: 'Cash', label: 'Cash', desc: '' },
                        { id: 'UPI', label: 'UPI', desc: '' },
                        { id: 'Original Payment', label: 'Original Payment', desc: '(Card / UPI / etc.)' },
                        { id: 'Store Credit', label: 'Store Credit', desc: '(Shop Balance)' },
                      ] as const
                    ).map((m) => {
                      const isSelected = refundMethod === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setRefundMethod(m.id as RefundMethod)}
                          className={`p-2 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                            isSelected
                              ? 'bg-white border-[#0A4D3C] text-slate-900 shadow-xs ring-1 ring-[#0A4D3C]'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-[#0A4D3C] bg-[#0A4D3C]'
                                : 'border-slate-300'
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <div>
                            <span className="font-semibold block text-xs leading-tight">
                              {m.label}
                            </span>
                            {m.desc && (
                              <span className="text-[9px] text-slate-400 leading-none">
                                {m.desc}
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ================= RIGHT COLUMN (5 COLS) ================= */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
              {/* Header: Exchange with Another Garment & Radios */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <ArrowLeftRight className="w-4 h-4 text-[#0A4D3C]" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                    Exchange with Another Garment
                  </h3>
                </div>

                {/* Workflow mode Radio choices */}
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="radio"
                      name="workflowMode"
                      checked={workflowMode === 'exchange'}
                      onChange={() => setWorkflowMode('exchange')}
                      className="w-4 h-4 text-[#0A4D3C] accent-[#0A4D3C] cursor-pointer"
                    />
                    <span>Exchange for another product</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-600">
                    <input
                      type="radio"
                      name="workflowMode"
                      checked={workflowMode === 'refund'}
                      onChange={() => setWorkflowMode('refund')}
                      className="w-4 h-4 text-[#0A4D3C] accent-[#0A4D3C] cursor-pointer"
                    />
                    <span>Return & Refund only</span>
                  </label>
                </div>
              </div>

              {/* IF EXCHANGE MODE */}
              {workflowMode === 'exchange' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Scan or Select Replacement Garment
                    </label>
                    <div className="relative">
                      <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={replacementSearch}
                        onChange={(e) => setReplacementSearch(e.target.value)}
                        placeholder="Scan barcode or search product..."
                        className="w-full pl-9 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0A4D3C]"
                      />
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>

                    {/* Autocomplete dropdown if typing */}
                    {replacementSuggestions.length > 0 && (
                      <div className="mt-1 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 space-y-1">
                        {replacementSuggestions.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => {
                              setSelectedReplacement({
                                productId: p.id,
                                productName: p.name,
                                size: p.size || 'L',
                                color: p.color || 'Sky Blue',
                                sku: p.sku,
                                price: p.sellingPrice,
                                stock: p.currentStock,
                              })
                              setReplacementSearch('')
                            }}
                            className="p-2 hover:bg-emerald-50 rounded-lg flex items-center justify-between text-xs cursor-pointer transition"
                          >
                            <div>
                              <div className="font-semibold text-slate-800">{p.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {p.sku} • Stock: {p.currentStock}
                              </div>
                            </div>
                            <span className="font-bold text-slate-900">
                              ₹{p.sellingPrice.toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selected Replacement Garment Card matching Mockup 2 */}
                  {selectedReplacement && (
                    <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={getProductImage(selectedReplacement.productName)}
                          alt={selectedReplacement.productName}
                          className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 p-1"
                        />
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                            {selectedReplacement.productName}
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Size: <span className="font-semibold text-slate-700">{selectedReplacement.size}</span> | SKU: <span className="font-mono font-semibold text-slate-600">{selectedReplacement.sku}</span>
                          </p>
                          <p className="text-[11px] text-emerald-700 font-medium">
                            Stock: {selectedReplacement.stock} pcs
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm sm:text-base">
                          ₹{selectedReplacement.price.toLocaleString('en-IN')}
                        </span>
                        <button
                          onClick={() => setSelectedReplacement(null)}
                          className="p-1 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Exchange Summary Box matching Mockup 2 */}
                  <div className="bg-[#FFFDF3] border border-[#F5E6B8] rounded-xl p-4 shadow-xs space-y-2.5">
                    <div className="flex items-center gap-2 pb-1.5 border-b border-[#F5E6B8]">
                      <Coins className="w-4 h-4 text-[#C9A45A]" />
                      <h4 className="text-xs font-bold text-slate-800">
                        Exchange Summary
                      </h4>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Original Item (Return)</span>
                        <span className="font-semibold text-rose-600">
                          - ₹{originalItemTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Replacement Item</span>
                        <span className="font-semibold text-slate-800">
                          + ₹{replacementItemTotal.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-[#F5E6B8] flex justify-between items-center text-xs sm:text-sm">
                        <span className="font-bold text-slate-900">
                          {priceDifference > 0
                            ? 'Price Difference (To Collect)'
                            : priceDifference < 0
                            ? 'Price Difference (Refund Due)'
                            : 'Even Exchange — ₹0 Due'}
                        </span>
                        <span
                          className={`text-base font-bold ${
                            priceDifference > 0
                              ? 'text-[#0A4D3C]'
                              : priceDifference < 0
                              ? 'text-rose-600'
                              : 'text-slate-700'
                          }`}
                        >
                          ₹{Math.abs(priceDifference).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* IF REFUND ONLY MODE */}
              {workflowMode === 'refund' && (
                <div className="bg-[#FFFDF3] border border-[#F5E6B8] rounded-xl p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-[#F5E6B8]">
                    <Coins className="w-4 h-4 text-[#C9A45A]" />
                    <h4 className="text-xs font-bold text-slate-800">
                      Refund Summary (if no exchange)
                    </h4>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Item Price ({returnQty} x ₹{selectedSaleItem?.price.toLocaleString('en-IN')})</span>
                      <span className="font-semibold text-slate-800">
                        ₹{originalItemTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Less: Discount</span>
                      <span className="font-semibold text-slate-500">₹0</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Less: Previous Refund</span>
                      <span className="font-semibold text-slate-500">₹0</span>
                    </div>

                    <div className="pt-2 border-t border-[#F5E6B8] flex justify-between items-center text-xs sm:text-sm">
                      <span className="font-bold text-slate-900">Refund Total</span>
                      <span className="text-base font-bold text-[#C9A45A]">
                        ₹{originalItemTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Action Buttons matching Mockup 2 */}
              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('sales-history')
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  onClick={handleSubmitTransaction}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#0A4D3C] hover:bg-[#083E30] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer flex items-center justify-center gap-2"
                >
                  {workflowMode === 'exchange' ? (
                    <>
                      <ArrowLeftRight className="w-4 h-4 text-[#C9A45A]" />
                      <span>
                        Process Exchange{' '}
                        {priceDifference > 0
                          ? `(Collect ₹${priceDifference})`
                          : priceDifference < 0
                          ? `(Refund ₹${Math.abs(priceDifference)})`
                          : '(₹0)'}
                      </span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4 text-[#C9A45A]" />
                      <span>Process Refund (₹{originalItemTotal.toLocaleString('en-IN')})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. TAB 2: Return History */}
      {activeTab === 'return-history' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Return & Refund History</h3>
              <p className="text-xs text-slate-500">Audit trail of all processed customer returns</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#EAEFF4]/80 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-2.5 px-3">Return Ref</th>
                  <th className="py-2.5 px-3">Original Bill</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Returned Items</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Condition</th>
                  <th className="py-2.5 px-3 text-right">Refund Amount</th>
                  <th className="py-2.5 px-3">Action / Method</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {returns.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No returns recorded yet.
                    </td>
                  </tr>
                ) : (
                  returns.map((ret) => (
                    <tr key={ret.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3 font-mono font-bold text-[#0A4D3C]">
                        {ret.returnNo}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-700">
                        {ret.originalInvoiceNo}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {ret.customerName}
                      </td>
                      <td className="py-3 px-3">
                        {ret.returnedItems.map((i, idx) => (
                          <div key={idx} className="font-medium text-slate-800">
                            {i.productName} ({i.qty} pc)
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{ret.reason}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                          {ret.returnedItems[0]?.condition || 'Available'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-rose-600">
                        ₹{ret.totalRefund.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        {ret.action}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            const slip = generateReturnSlipHtml(ret)
                            handlePrintSlip(slip)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Slip</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. TAB 3: Exchange History */}
      {activeTab === 'exchange-history' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Garment Exchange History</h3>
              <p className="text-xs text-slate-500">Record of replacement garments & price adjustments</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#EAEFF4]/80 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-2.5 px-3">Exchange Ref</th>
                  <th className="py-2.5 px-3">Original Bill</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Returned Garment</th>
                  <th className="py-2.5 px-3">Replacement Garment</th>
                  <th className="py-2.5 px-3 text-right">Difference</th>
                  <th className="py-2.5 px-3">Payment Mode</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {exchanges.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No exchanges recorded yet.
                    </td>
                  </tr>
                ) : (
                  exchanges.map((exc) => (
                    <tr key={exc.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3 font-mono font-bold text-[#0A4D3C]">
                        {exc.exchangeNo}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-700">
                        {exc.originalInvoiceNo}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {exc.customerName}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-rose-700">
                          - {exc.returnedItem.productName} ({exc.returnedItem.variantSize})
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-emerald-700">
                          + {exc.replacementItem.productName} ({exc.replacementItem.variantSize})
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold">
                        {exc.priceDifference > 0 ? (
                          <span className="text-emerald-700">+₹{exc.priceDifference}</span>
                        ) : exc.priceDifference < 0 ? (
                          <span className="text-rose-600">-₹{Math.abs(exc.priceDifference)}</span>
                        ) : (
                          <span className="text-slate-500">₹0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        {exc.paymentMethod}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            const slip = generateExchangeSlipHtml(exc)
                            handlePrintSlip(slip)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Slip</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slip Print Modal Dialog if slip generated */}
      {receiptHtmlToPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl border border-slate-200">
            <div className="text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">Transaction Complete!</h3>
              <p className="text-xs text-slate-500">Thermal voucher has been created.</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setReceiptHtmlToPrint(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handlePrintSlip(receiptHtmlToPrint)
                  setReceiptHtmlToPrint(null)
                }}
                className="flex-1 py-2 rounded-xl bg-[#0A4D3C] text-white text-xs font-bold hover:bg-[#083E30] transition flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Print Thermal Slip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
