import React, { useMemo, useState } from 'react'
import {
  Boxes,
  ArrowUpDown,
  History,
  AlertTriangle,
  Search,
  Plus,
  Minus,
  X,
  Tag,
  IndianRupee,
  PackageX,
  Layers,
} from 'lucide-react'
import { usePosStore, Product } from '../stores/posStore'
import { BarcodeLabelPrintModal } from '../components/modals/BarcodeLabelPrintModal'
import { ProductGarmentVisual } from '../components/pos/ProductGarmentVisual'

type StockFilter = 'all' | 'healthy' | 'low' | 'out'

export const InventoryPage: React.FC = () => {
  const { products, categories, stockMovements, currentCashier, adjustStock } = usePosStore()

  const [activeTab, setActiveTab] = useState<'stock' | 'movements'>('stock')
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState<StockFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [movementSearch, setMovementSearch] = useState('')
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null)
  const [adjustQty, setAdjustQty] = useState<number>(0)
  const [adjustReason, setAdjustReason] = useState<string>('Physical Stock Count Correction')
  const [printingProduct, setPrintingProduct] = useState<Product | null>(null)

  const totalStock = useMemo(
    () => products.reduce((acc, p) => acc + p.currentStock, 0),
    [products]
  )
  const totalValuation = useMemo(
    () => products.reduce((acc, p) => acc + p.currentStock * p.purchasePrice, 0),
    [products]
  )
  const lowStockProducts = useMemo(
    () => products.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStockThreshold),
    [products]
  )
  const outOfStockProducts = useMemo(
    () => products.filter((p) => p.currentStock === 0),
    [products]
  )

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!adjustingProduct || adjustQty === 0) return

    adjustStock(adjustingProduct.id, adjustQty, adjustReason, currentCashier.name)
    setAdjustingProduct(null)
    setAdjustQty(0)
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)

      if (!matchesQuery) return false
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false

      if (stockFilter === 'out') return p.currentStock === 0
      if (stockFilter === 'low') return p.currentStock > 0 && p.currentStock <= p.minStockThreshold
      if (stockFilter === 'healthy') return p.currentStock > p.minStockThreshold
      return true
    })
  }, [products, search, categoryFilter, stockFilter])

  const filteredMovements = useMemo(() => {
    const q = movementSearch.trim().toLowerCase()
    if (!q) return stockMovements
    return stockMovements.filter(
      (sm) =>
        sm.productName.toLowerCase().includes(q) ||
        sm.reference.toLowerCase().includes(q) ||
        sm.reason.toLowerCase().includes(q) ||
        sm.staffName.toLowerCase().includes(q)
    )
  }, [stockMovements, movementSearch])

  const getStockBadge = (p: Product) => {
    if (p.currentStock === 0) {
      return {
        label: 'Out of Stock',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
        barCls: 'bg-rose-500',
      }
    }
    if (p.currentStock <= p.minStockThreshold) {
      return {
        label: 'Low Stock',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        barCls: 'bg-amber-500',
      }
    }
    return {
      label: 'In Stock',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      barCls: 'bg-emerald-600',
    }
  }

  return (
    <div className="p-3.5 sm:p-6 space-y-5 sm:space-y-6 max-w-[1720px] mx-auto animate-entrance">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#8A652F] mb-1">
            <Layers className="w-3.5 h-3.5" />
            <span>Floor & Warehouse Ledger</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#1A1411] tracking-tight leading-tight">
            Inventory & Stock Control
          </h1>
          <p className="text-xs sm:text-sm text-[#6E655D] mt-1">
            Real-time multi-rack garment stock levels, reorder alerts, label printing & movement audits
          </p>
        </div>

        {/* Actions & Segmented Tabs */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPrintingProduct(products[0] || null)}
            disabled={products.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-gradient hover:brightness-105 active:scale-[0.98] text-[#161210] font-extrabold text-xs sm:text-[13px] shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Tag className="h-4 w-4 shrink-0" />
            <span>Print Barcode Labels</span>
          </button>

          <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-white border border-[#EAE2D6] p-1 rounded-xl shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'stock'
                  ? 'bg-[#161210] text-[#E8C99B] shadow-xs'
                  : 'text-[#6E655D] hover:text-[#1A1411] hover:bg-[#FAF7F2]'
              }`}
            >
              <Boxes className="h-3.5 w-3.5 shrink-0" />
              <span>Stock Balances</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('movements')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'movements'
                  ? 'bg-[#161210] text-[#E8C99B] shadow-xs'
                  : 'text-[#6E655D] hover:text-[#1A1411] hover:bg-[#FAF7F2]'
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>Movements ({stockMovements.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('stock')
            setStockFilter('all')
          }}
          className={`pos-card pos-card-hover p-4 sm:p-5 text-left cursor-pointer transition ${
            stockFilter === 'all' && activeTab === 'stock' ? 'ring-2 ring-[#C89B62]/50' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6E655D] uppercase tracking-wider">
              Total In-Stock
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#161210] text-[#E8C99B] flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#1A1411] num-tabular mt-2 leading-none">
            {totalStock.toLocaleString('en-IN')}{' '}
            <span className="text-xs font-semibold text-[#6E655D]">pcs</span>
          </div>
          <span className="text-[11px] text-[#6E655D] mt-2 block">
            Across {products.length} active SKUs
          </span>
        </button>

        <div className="pos-card p-4 sm:p-5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6E655D] uppercase tracking-wider">
              Cost Valuation
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FAF6EE] border border-[#E5D3B8] text-[#8A652F] flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-[#8A652F] num-tabular mt-2 leading-none">
            ₹{totalValuation.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-[#6E655D] mt-2 block">Purchase value on floor</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('stock')
            setStockFilter(stockFilter === 'low' ? 'all' : 'low')
          }}
          className={`pos-card pos-card-hover p-4 sm:p-5 text-left cursor-pointer transition ${
            stockFilter === 'low' ? 'ring-2 ring-amber-400 bg-amber-50/30' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6E655D] uppercase tracking-wider">
              Low Stock
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-amber-700 num-tabular mt-2 leading-none">
            {lowStockProducts.length}
          </div>
          <span className="text-[11px] text-amber-800/80 mt-2 block font-medium">
            {stockFilter === 'low' ? 'Showing low stock • Tap to clear' : 'Below safety threshold'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('stock')
            setStockFilter(stockFilter === 'out' ? 'all' : 'out')
          }}
          className={`pos-card pos-card-hover p-4 sm:p-5 text-left cursor-pointer transition ${
            stockFilter === 'out' ? 'ring-2 ring-rose-400 bg-rose-50/30' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-[#6E655D] uppercase tracking-wider">
              Out of Stock
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <PackageX className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-[28px] font-extrabold text-rose-700 num-tabular mt-2 leading-none">
            {outOfStockProducts.length}
          </div>
          <span className="text-[11px] text-rose-700/80 mt-2 block font-medium">
            {stockFilter === 'out' ? 'Showing stock-out • Tap to clear' : 'Needs immediate restock'}
          </span>
        </button>
      </div>

      {/* Main Content */}
      {activeTab === 'stock' ? (
        <div className="pos-card overflow-hidden">
          {/* Responsive Filter Bar */}
          <div className="p-3.5 sm:p-4 border-b border-[#EAE2D6] bg-[#FAF7F2] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-0 sm:max-w-sm">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C8177]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product, SKU or barcode..."
                  className="w-full min-h-10 pl-10 pr-3 py-2 bg-white border border-[#DED5C8] rounded-xl text-xs sm:text-[13px] font-medium text-[#1A1411] input-focus-glow"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="min-h-10 px-3 py-2 bg-white border border-[#DED5C8] rounded-xl text-xs font-semibold text-[#3B332C] outline-none focus:border-[#C89B62]"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
              {(
                [
                  { id: 'all', label: `All (${products.length})` },
                  {
                    id: 'healthy',
                    label: `Healthy (${products.length - lowStockProducts.length - outOfStockProducts.length})`,
                  },
                  { id: 'low', label: `Low (${lowStockProducts.length})` },
                  { id: 'out', label: `Out (${outOfStockProducts.length})` },
                ] as { id: StockFilter; label: string }[]
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStockFilter(chip.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    stockFilter === chip.id
                      ? 'bg-[#161210] text-[#E8C99B] border-[#161210]'
                      : 'bg-white text-[#6E655D] border-[#EAE2D6] hover:bg-stone-50'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2.5">
              <Boxes className="w-10 h-10 text-[#C89B62] mx-auto opacity-70" />
              <h3 className="text-sm font-bold text-[#1A1411]">No matching inventory items</h3>
              <p className="text-xs text-[#6E655D]">
                Try clearing your search query, category filter, or stock status filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setCategoryFilter('all')
                  setStockFilter('all')
                }}
                className="px-4 py-2 rounded-xl border border-[#DED5C8] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#1A1411] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-[13px]">
                  <thead className="bg-[#FAF7F2] border-b border-[#EAE2D6] text-[11px] uppercase tracking-wider text-[#6E655D] font-bold">
                    <tr>
                      <th className="py-3.5 px-4">Garment / Product</th>
                      <th className="py-3.5 px-3">SKU & Barcode</th>
                      <th className="py-3.5 px-3">Category</th>
                      <th className="py-3.5 px-3 text-right">Cost</th>
                      <th className="py-3.5 px-3 text-right">Retail</th>
                      <th className="py-3.5 px-3 text-center">Buffer</th>
                      <th className="py-3.5 px-3 text-center">Stock Level</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9DF]">
                    {filteredProducts.map((p) => {
                      const badge = getStockBadge(p)
                      const ratio = Math.min(
                        100,
                        Math.round((p.currentStock / Math.max(1, p.minStockThreshold * 3)) * 100)
                      )

                      return (
                        <tr key={p.id} className="hover:bg-[#FAF7F2]/80 transition">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-[#F5F0E8] border border-[#EAE2D6] flex items-center justify-center shrink-0 overflow-hidden">
                                <ProductGarmentVisual product={p} className="w-8 h-8 object-contain" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-[#1A1411] truncate max-w-[240px]">
                                  {p.name}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#6E655D]">
                                  {p.size && (
                                    <span className="px-1.5 py-0.2 rounded bg-stone-100 border border-stone-200 font-medium">
                                      {p.size}
                                    </span>
                                  )}
                                  {p.color && <span>{p.color}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono">
                            <div className="text-xs font-bold text-[#3B332C]">{p.sku}</div>
                            <span className="inline-block mt-1 text-[10px] font-bold tracking-wider bg-[#161210] text-[#E8C99B] px-2 py-0.5 rounded-md">
                              {p.barcode}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#EAE2D6] text-[11px] font-semibold text-[#5C411C]">
                              {p.categoryName}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right num-tabular font-medium text-[#6E655D]">
                            ₹{p.purchasePrice.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-3 text-right num-tabular font-extrabold text-[#1A1411]">
                            ₹{p.sellingPrice.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-3 text-center num-tabular text-xs font-medium text-[#6E655D]">
                            {p.minStockThreshold} pcs
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-col items-center gap-1">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-bold num-tabular ${badge.cls}`}
                              >
                                {p.currentStock} pcs
                              </span>
                              <div className="w-16 h-1.5 rounded-full bg-stone-200 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${badge.barCls}`}
                                  style={{ width: `${ratio}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPrintingProduct(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FAF6EE] hover:bg-[#F3E9D7] border border-[#DFC9AA] text-[#6E4E21] rounded-lg text-xs font-bold transition cursor-pointer"
                                title="Print Barcode Labels"
                              >
                                <Tag className="h-3.5 w-3.5" />
                                <span>Labels</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustingProduct(p)
                                  setAdjustQty(0)
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#161210] hover:bg-[#2A221D] text-[#E8C99B] rounded-lg text-xs font-bold transition cursor-pointer"
                              >
                                <ArrowUpDown className="h-3.5 w-3.5" />
                                <span>Adjust</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Small Tablet Card List */}
              <div className="md:hidden divide-y divide-[#EAE2D6]">
                {filteredProducts.map((p) => {
                  const badge = getStockBadge(p)
                  return (
                    <div key={p.id} className="p-3.5 space-y-3 bg-white">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#F5F0E8] border border-[#EAE2D6] flex items-center justify-center shrink-0">
                          <ProductGarmentVisual product={p} className="w-9 h-9 object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-bold text-sm text-[#1A1411] leading-snug break-words">
                              {p.name}
                            </h3>
                            <span
                              className={`shrink-0 px-2.5 py-0.5 rounded-full border text-[11px] font-bold num-tabular ${badge.cls}`}
                            >
                              {p.currentStock} pcs
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[11px] font-semibold text-[#6E655D]">
                              {p.categoryName}
                            </span>
                            {p.size && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-stone-100 border border-stone-200 font-semibold">
                                {p.size}
                              </span>
                            )}
                            <span className="text-[10px] font-mono font-bold bg-[#161210] text-[#E8C99B] px-1.5 py-0.5 rounded">
                              {p.barcode}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-[#FAF7F2] rounded-xl p-2.5 text-center border border-[#EAE2D6]">
                        <div>
                          <div className="text-[10px] uppercase font-bold text-[#6E655D]">Cost</div>
                          <div className="text-xs font-bold text-[#3B332C] num-tabular mt-0.5">
                            ₹{p.purchasePrice.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-bold text-[#6E655D]">Retail</div>
                          <div className="text-xs font-extrabold text-[#1A1411] num-tabular mt-0.5">
                            ₹{p.sellingPrice.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-bold text-[#6E655D]">Buffer</div>
                          <div className="text-xs font-bold text-[#6E655D] num-tabular mt-0.5">
                            {p.minStockThreshold} pcs
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPrintingProduct(p)}
                          className="min-h-10 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9AA] bg-[#FAF6EE] text-[#6E4E21] text-xs font-bold cursor-pointer"
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>Print Labels</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustingProduct(p)
                            setAdjustQty(0)
                          }}
                          className="min-h-10 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#161210] text-[#E8C99B] text-xs font-bold cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span>Adjust Stock</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        /* Audit Movements Log Tab */
        <div className="pos-card overflow-hidden">
          <div className="p-3.5 sm:p-4 bg-[#FAF7F2] border-b border-[#EAE2D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#1A1411]">
                Comprehensive Inventory Movement Ledger
              </h3>
              <p className="text-xs text-[#6E655D]">
                Tracks every sale, inward shipment, customer return, and manual stock adjustment
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8C8177]" />
              <input
                type="search"
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="Search movement, invoice, staff..."
                className="w-full min-h-10 pl-9 pr-3 py-1.5 bg-white border border-[#DED5C8] rounded-xl text-xs font-medium input-focus-glow"
              />
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-[#6E655D]">
              No stock movements match your search.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#EAE2D6] text-[11px] uppercase tracking-wider text-[#6E655D] font-bold">
                    <tr>
                      <th className="py-3 px-4">Date & Time</th>
                      <th className="py-3 px-3">Product Name</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3 text-center">Change</th>
                      <th className="py-3 px-3 text-center">Before → After</th>
                      <th className="py-3 px-3">Reference</th>
                      <th className="py-3 px-3">Reason</th>
                      <th className="py-3 px-4 text-right">Staff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9DF]">
                    {filteredMovements.map((sm) => (
                      <tr key={sm.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-2.5 px-4 text-[#6E655D] whitespace-nowrap">{sm.timestamp}</td>
                        <td className="py-2.5 px-3 font-bold text-[#1A1411]">{sm.productName}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              sm.type === 'INWARD'
                                ? 'bg-sky-50 text-sky-700'
                                : sm.type === 'SALE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : sm.type === 'RETURN'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {sm.type}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-center font-extrabold font-mono ${
                            sm.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {sm.quantity > 0 ? `+${sm.quantity}` : sm.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[#6E655D]">
                          {sm.previousStock} → {sm.newStock}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#1A1411] font-semibold">
                          {sm.reference}
                        </td>
                        <td className="py-2.5 px-3 text-[#6E655D]">{sm.reason}</td>
                        <td className="py-2.5 px-4 text-right text-[#1A1411] font-semibold">
                          {sm.staffName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-[#EAE2D6]">
                {filteredMovements.map((sm) => (
                  <div key={sm.id} className="p-3.5 space-y-2 bg-white text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-[#1A1411]">{sm.productName}</div>
                      <span
                        className={`font-mono font-extrabold ${
                          sm.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {sm.quantity > 0 ? `+${sm.quantity}` : sm.quantity} ({sm.previousStock} → {sm.newStock})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E655D]">
                      <span className="px-2 py-0.5 rounded bg-stone-100 font-bold text-[#1A1411]">
                        {sm.type}
                      </span>
                      <span className="font-mono font-semibold text-[#1A1411]">{sm.reference}</span>
                      <span>• {sm.staffName}</span>
                    </div>
                    <div className="text-[11px] text-[#6E655D] flex justify-between gap-2">
                      <span className="truncate">{sm.reason}</span>
                      <span className="shrink-0">{sm.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Adjust Stock Modal (Bottom sheet on mobile, centered on desktop) */}
      {adjustingProduct && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#EAE2D6] w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 bg-[#161210] text-white flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#E8C99B]">
                  Stock Adjustment
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {adjustingProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingProduct(null)}
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-4 text-xs sm:text-[13px]">
              <div className="p-3.5 bg-[#FAF7F2] rounded-xl border border-[#EAE2D6] flex justify-between items-center">
                <div>
                  <div className="text-[11px] text-[#6E655D] font-medium">Current Stock</div>
                  <div className="text-lg font-extrabold text-[#1A1411] font-mono">
                    {adjustingProduct.currentStock} pcs
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#6E655D] font-medium">Updated Stock</div>
                  <div className="text-lg font-extrabold text-[#8A652F] font-mono">
                    {Math.max(0, adjustingProduct.currentStock + adjustQty)} pcs
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-[#1A1411] block">
                  Quantity Change (+ add / - deduct)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustQty((q) => q - 1)}
                    className="min-h-11 w-11 rounded-xl border border-[#DED5C8] bg-white hover:bg-[#FAF7F2] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Number(e.target.value))}
                    className="flex-1 min-h-11 px-3 py-2 border border-[#DED5C8] rounded-xl text-center text-base font-mono font-extrabold input-focus-glow"
                  />
                  <button
                    type="button"
                    onClick={() => setAdjustQty((q) => q + 1)}
                    className="min-h-11 w-11 rounded-xl border border-[#DED5C8] bg-white hover:bg-[#FAF7F2] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[-10, -5, 5, 10, 25].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => setAdjustQty((q) => q + delta)}
                      className="px-2.5 py-1 rounded-lg border border-[#EAE2D6] bg-[#FAF7F2] hover:bg-[#F3E9D7] text-[11px] font-bold text-[#5C411C] cursor-pointer"
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-[#1A1411] block">Audit Reason *</label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 border border-[#DED5C8] rounded-xl bg-white font-medium input-focus-glow"
                >
                  <option value="Physical Stock Count Correction">Physical Stock Count Correction</option>
                  <option value="Damaged / Stained Garment">Damaged / Stained Garment</option>
                  <option value="Display / Mannequin Sample">Display / Mannequin Sample</option>
                  <option value="Vendor Discrepancy Reconciliation">Vendor Discrepancy Reconciliation</option>
                  <option value="Customer Return Restock">Customer Return Restock</option>
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-[#EAE2D6]">
                <button
                  type="button"
                  onClick={() => setAdjustingProduct(null)}
                  className="min-h-11 px-4 py-2 border border-[#DED5C8] rounded-xl font-bold text-[#3B332C] hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustQty === 0}
                  className="min-h-11 px-5 py-2 bg-[#161210] hover:bg-[#2A221D] text-[#E8C99B] font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-40"
                >
                  Confirm Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barcode Label Print Modal */}
      {printingProduct && (
        <BarcodeLabelPrintModal
          product={printingProduct}
          onClose={() => setPrintingProduct(null)}
        />
      )}
    </div>
  )
}
