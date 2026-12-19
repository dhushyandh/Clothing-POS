import React, { useState } from 'react'
import {
  Boxes,
  ArrowUpDown,
  History,
  AlertTriangle,
  Search,
  Plus,
  Minus,
  CheckCircle2,
  X,
  FileText,
  Tag,
  Printer,
} from 'lucide-react'
import { usePosStore, Product, StockMovement } from '../stores/posStore'
import { BarcodeLabelPrintModal } from '../components/modals/BarcodeLabelPrintModal'

export const InventoryPage: React.FC = () => {
  const { products, stockMovements, currentCashier, adjustStock } = usePosStore()

  const [activeTab, setActiveTab] = useState<'stock' | 'movements'>('stock')
  const [search, setSearch] = useState('')
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null)
  const [adjustQty, setAdjustQty] = useState<number>(0)
  const [adjustReason, setAdjustReason] = useState<string>('Inventory Count Correction')
  const [printingProduct, setPrintingProduct] = useState<Product | null>(null)

  const totalStock = products.reduce((acc, p) => acc + p.currentStock, 0)
  const totalValuation = products.reduce((acc, p) => acc + p.currentStock * p.purchasePrice, 0)
  const lowStockProducts = products.filter((p) => p.currentStock <= p.minStockThreshold)

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!adjustingProduct || adjustQty === 0) return

    adjustStock(adjustingProduct.id, adjustQty, adjustReason, currentCashier.name)
    setAdjustingProduct(null)
    setAdjustQty(0)
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.includes(search)
  )

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Inventory & Stock Control
          </h2>
          <p className="text-xs text-[#64748B]">
            Real-time multi-rack stock balance, inventory adjustments & audit logs
          </p>
        </div>

        {/* Tab switchers & Print Button */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setPrintingProduct(products[0] || null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#E5BB59] to-[#C9A45A] hover:brightness-105 active:scale-95 text-slate-950 font-black rounded-xl text-xs shadow-xs transition cursor-pointer"
          >
            <Tag className="h-3.5 w-3.5" />
            <span>Print Barcode Labels</span>
          </button>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
            <button
              onClick={() => setActiveTab('stock')}
              className={`px-4 py-2 rounded-lg font-bold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'stock'
                  ? 'bg-[#12833C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Boxes className="h-4 w-4" />
              <span>Stock Balances</span>
            </button>
            <button
              onClick={() => setActiveTab('movements')}
              className={`px-4 py-2 rounded-lg font-bold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'movements'
                  ? 'bg-[#12833C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="h-4 w-4" />
              <span>Audit Movements ({stockMovements.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Total In-Stock Items</span>
          <div className="text-2xl font-extrabold text-[#17212B] num-tabular mt-1">
            {totalStock} <span className="text-xs font-normal text-slate-400">units</span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Across {products.length} product SKUs</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Stock Value (Purchase)</span>
          <div className="text-2xl font-extrabold text-[#12833C] num-tabular mt-1">
            ₹{totalValuation.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Cost of goods in hand</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Critical Low Stock</span>
          <div className="text-2xl font-extrabold text-[#C73535] num-tabular mt-1">
            {lowStockProducts.length}
          </div>
          <span className="text-[11px] text-rose-600 mt-1 block font-medium">Reorder buffer breached</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Stock Out Items</span>
          <div className="text-2xl font-extrabold text-[#64748B] num-tabular mt-1">
            {products.filter((p) => p.currentStock === 0).length}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Zero inventory count</span>
        </div>
      </div>

      {/* Main Tab Views */}
      {activeTab === 'stock' ? (
        <div className="pos-card overflow-hidden">
          {/* Search bar */}
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="relative w-80">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stock by SKU, product name..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:border-[#12833C]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-3">SKU</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-right">Cost Price</th>
                  <th className="py-3 px-3 text-right">Retail Value</th>
                  <th className="py-3 px-3 text-center">Safety Buffer</th>
                  <th className="py-3 px-3 text-center">Current Stock</th>
                  <th className="py-3 px-4 text-right">Stock Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const isLow = p.currentStock <= p.minStockThreshold

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold text-[#17212B]">
                        {p.name}
                        {p.size && <span className="ml-2 font-normal text-slate-500">({p.size})</span>}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <div className="text-slate-800 font-semibold">{p.sku}</div>
                        <span className="inline-block mt-0.5 text-[10px] font-black tracking-wider bg-slate-900 text-white px-1.5 py-0.2 rounded">
                          {p.barcode}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{p.categoryName}</td>
                      <td className="py-3 px-3 text-right num-tabular font-medium text-slate-600">
                        ₹{p.purchasePrice}
                      </td>
                      <td className="py-3 px-3 text-right num-tabular font-bold text-[#17212B]">
                        ₹{p.sellingPrice}
                      </td>
                      <td className="py-3 px-3 text-center num-tabular text-slate-500">
                        {p.minStockThreshold} pcs
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold num-tabular ${
                            isLow
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {p.currentStock} pcs
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setPrintingProduct(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#854D0E] rounded text-[11px] font-bold transition cursor-pointer"
                            title="Print Barcode Labels"
                          >
                            <Tag className="h-3 w-3" />
                            <span>Labels</span>
                          </button>
                          <button
                            onClick={() => {
                              setAdjustingProduct(p)
                              setAdjustQty(0)
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-[11px] font-bold text-slate-700 transition cursor-pointer"
                          >
                            <ArrowUpDown className="h-3 w-3" />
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
        </div>
      ) : (
        /* Audit Movements Log Tab */
        <div className="pos-card overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h3 className="text-xs font-bold text-[#17212B]">
              Comprehensive Inventory Movement Ledger
            </h3>
            <p className="text-[11px] text-slate-500">
              Tracks every sale, inward shipment, customer return, and manual adjustment
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-3">Product Name</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-center">Change</th>
                  <th className="py-3 px-3 text-center">Before → After</th>
                  <th className="py-3 px-3">Reference / Doc</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-4 text-right">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockMovements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No stock movements recorded yet. Make a sale or purchase to see live logs.
                    </td>
                  </tr>
                ) : (
                  stockMovements.map((sm) => (
                    <tr key={sm.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 text-slate-600">{sm.timestamp}</td>
                      <td className="py-2.5 px-3 font-bold text-[#17212B]">{sm.productName}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            sm.type === 'INWARD'
                              ? 'bg-blue-50 text-blue-700'
                              : sm.type === 'SALE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : sm.type === 'RETURN'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-purple-50 text-purple-700'
                          }`}
                        >
                          {sm.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold font-mono">
                        {sm.quantity > 0 ? `+${sm.quantity}` : sm.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                        {sm.previousStock} → {sm.newStock}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 font-semibold">
                        {sm.reference}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{sm.reason}</td>
                      <td className="py-2.5 px-4 text-right text-slate-700 font-medium">
                        {sm.staffName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Manual Stock Adjustment</h3>
                <p className="text-[11px] text-slate-400">{adjustingProduct.name}</p>
              </div>
              <button
                onClick={() => setAdjustingProduct(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                <span className="text-slate-600 font-medium">Current Stock on Floor:</span>
                <span className="text-base font-extrabold text-[#17212B] font-mono">
                  {adjustingProduct.currentStock} pcs
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Adjustment Quantity (+ to add, - to deduct)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Number(e.target.value))}
                    className="flex-1 p-2 border border-slate-300 rounded-lg text-sm font-mono font-bold"
                  />
                  <div className="text-xs font-bold text-slate-600">
                    Result:{' '}
                    <span className="text-[#12833C] font-mono font-extrabold text-sm">
                      {Math.max(0, adjustingProduct.currentStock + adjustQty)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Audit Reason *</label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Physical Stock Count Correction">Physical Stock Count Correction</option>
                  <option value="Damaged / Stained Garment">Damaged / Stained Garment</option>
                  <option value="Display / Mannequin Sample">Display / Mannequin Sample</option>
                  <option value="Vendor Discrepancy Reconciliation">Vendor Discrepancy Reconciliation</option>
                  <option value="Customer Return Restock">Customer Return Restock</option>
                </select>
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setAdjustingProduct(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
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
