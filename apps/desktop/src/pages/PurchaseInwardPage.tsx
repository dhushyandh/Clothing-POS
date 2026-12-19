import React, { useState } from 'react'
import {
  Truck,
  Plus,
  Search,
  FileText,
  Building2,
  Trash2,
  X,
  CheckCircle2,
  ArrowRight,
  Filter,
  DollarSign,
  Package,
  Layers,
  Calendar,
  Eye,
  Download,
  Printer,
  ChevronRight,
} from 'lucide-react'
import { usePosStore, PurchaseInward, PurchaseItem } from '../stores/posStore'
import { PurchaseDetailsModal } from '../components/modals/PurchaseDetailsModal'
import { CopyableInvoice } from '../components/common/CopyableInvoice'
import { toast } from 'sonner'

export const PurchaseInwardPage: React.FC = () => {
  const { purchases, vendors, products, createPurchaseInward } = usePosStore()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseInward | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [vendorFilter, setVendorFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Partial' | 'Unpaid'>('ALL')
  const [selectedVendorId, setSelectedVendorId] = useState(vendors[0]?.id || '')

  // New Purchase Inward State (No consignment items, no notes)
  const [manualInvoiceNo, setManualInvoiceNo] = useState('')
  const [inwardGrandTotal, setInwardGrandTotal] = useState<number>(15000)
  const [paidAmount, setPaidAmount] = useState<number>(5000)
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer / NEFT')

  const balanceDue = Math.max(0, inwardGrandTotal - paidAmount)
  const paymentStatus = balanceDue === 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const vendor = vendors.find((v) => v.id === selectedVendorId)
    if (!vendor) {
      toast.error('Please select a valid supplier.')
      return
    }

    if (inwardGrandTotal <= 0) {
      toast.error('Please enter a valid grand total.')
      return
    }

    const newInward = createPurchaseInward({
      invoiceNo: manualInvoiceNo.trim() || undefined,
      vendorId: vendor.id,
      vendorName: vendor.name,
      vendorGstin: vendor.gstin,
      vendorPhone: vendor.phone,
      date: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      items: [],
      subtotal: inwardGrandTotal,
      tax: 0,
      grandTotal: inwardGrandTotal,
      paidAmount,
      balanceDue,
      status: paymentStatus,
      paymentMethod,
    })

    setIsModalOpen(false)
    setManualInvoiceNo('')
    setInwardGrandTotal(15000)
    setPaidAmount(0)
    toast.success(`Purchase inward recorded (${newInward.invoiceNo})`)
    setSelectedPurchase(newInward)
  }

  // Filtered Purchases for Purchase History
  const filteredPurchases = purchases.filter((pur) => {
    const matchesSearch =
      pur.invoiceNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pur.vendorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pur.items.some((i) => i.productName.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesVendor = vendorFilter === 'ALL' || pur.vendorId === vendorFilter
    const matchesStatus = statusFilter === 'ALL' || pur.status === statusFilter

    return matchesSearch && matchesVendor && matchesStatus
  })

  // Aggregate Metrics
  const totalInwardValue = purchases.reduce((acc, p) => acc + p.grandTotal, 0)
  const totalPaidToVendors = purchases.reduce((acc, p) => acc + p.paidAmount, 0)
  const totalPendingDues = purchases.reduce((acc, p) => acc + p.balanceDue, 0)
  const totalUnitsInwarded = purchases.reduce(
    (acc, p) => acc + p.items.reduce((s, i) => s + i.qty, 0),
    0
  )

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-50 text-[#12833C] border border-emerald-200">
              <Truck className="h-5 w-5" />
            </span>
            <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              Purchase History & Goods Inward
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Complete goods received vouchers, mill shipments, itemized invoice breakdown & supplier ledgers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setPaidAmount(0)
              setIsModalOpen(true)
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Purchase Inward</span>
          </button>
        </div>
      </div>

      {/* 2. SUMMARY METRICS CARDS (5 KPIs) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="pos-card p-4">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
            Total Inward Orders
          </span>
          <div className="text-2xl font-black text-[#17212B] num-tabular mt-1">
            {purchases.length}
          </div>
          <span className="text-[11px] text-slate-400">Consignments recorded</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
            Total Garments Received
          </span>
          <div className="text-2xl font-black text-[#12833C] num-tabular mt-1">
            {totalUnitsInwarded.toLocaleString('en-IN')}{' '}
            <span className="text-xs font-semibold">pcs</span>
          </div>
          <span className="text-[11px] text-slate-400">Credited to inventory</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
            Gross Purchases
          </span>
          <div className="text-2xl font-black text-[#17212B] num-tabular mt-1">
            ₹{totalInwardValue.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Total invoice valuation</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
            Settled Payments
          </span>
          <div className="text-2xl font-black text-emerald-700 num-tabular mt-1">
            ₹{totalPaidToVendors.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-emerald-600 font-medium">Cleared via bank/cash</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">
            Pending Vendor Dues
          </span>
          <div className="text-2xl font-black text-[#C73535] num-tabular mt-1">
            ₹{totalPendingDues.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-rose-600 font-bold">Outstanding balance</span>
        </div>
      </div>

      {/* 3. PURCHASE HISTORY REGISTRY SECTION */}
      <div className="pos-card overflow-hidden">
        {/* Search & Filter Bar */}
        <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex-1 max-w-md relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Invoice No, Vendor Name, or Product..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-[#12833C] transition"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Vendor Filter */}
            <div className="flex items-center gap-1.5 text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 outline-none text-xs cursor-pointer"
              >
                <option value="ALL">All Vendors ({vendors.length})</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter Tabs */}
            <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-xs font-semibold">
              {(['ALL', 'Paid', 'Partial', 'Unpaid'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer text-xs ${
                    statusFilter === st
                      ? 'bg-[#0D1117] text-[#E5BB59] font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Purchase Inward Detailed Registry Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0D1117] text-white font-semibold">
              <tr>
                <th className="py-3 px-4">Invoice Number</th>
                <th className="py-3 px-3">Date & Vendor</th>
                <th className="py-3 px-3 text-right">Grand Total (₹)</th>
                <th className="py-3 px-3 text-right">Amount Paid</th>
                <th className="py-3 px-3 text-right">Balance Due</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="font-semibold">No purchase history matches your filters.</p>
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((pur) => {
                  return (
                    <tr
                      key={pur.id}
                      onClick={() => setSelectedPurchase(pur)}
                      className="hover:bg-slate-50 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-[#12833C]">
                        <CopyableInvoice invoiceNo={pur.invoiceNo} />
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-[#17212B] group-hover:text-[#12833C] transition-colors">
                          {pur.vendorName}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                          <span>{pur.date}</span>
                          {pur.vendorGstin && <span>• {pur.vendorGstin}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular font-black text-[#17212B] text-sm">
                        ₹{pur.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular text-emerald-700 font-bold">
                        ₹{pur.paidAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular font-bold text-[#C73535]">
                        ₹{pur.balanceDue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                            pur.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : pur.status === 'Partial'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {pur.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedPurchase(pur)
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#12833C] hover:text-white text-slate-700 font-bold text-[11px] transition cursor-pointer"
                        >
                          <span>Details</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. PURCHASE DETAILS MODAL (Opens with all itemized details) */}
      <PurchaseDetailsModal
        purchase={selectedPurchase}
        isOpen={!!selectedPurchase}
        onClose={() => setSelectedPurchase(null)}
      />

      {/* 5. NEW PURCHASE INWARD MODAL (Clean layout: no consignment items, no notes) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 bg-[#0D1117] text-white flex items-center justify-between border-b border-[#26303D]">
              <div>
                <h3 className="text-sm font-bold text-[#E5BB59]">Record Purchase Inward</h3>
                <p className="text-[11px] text-[#8EA8A3]">
                  Enter supplier bill amount and payment details
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Select Vendor / Supplier *</label>
                  <select
                    value={selectedVendorId}
                    onChange={(e) => setSelectedVendorId(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white text-xs outline-none focus:border-[#12833C]"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} (Bal: ₹{v.outstandingBalance.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Invoice Number</label>
                  <input
                    type="text"
                    value={manualInvoiceNo}
                    onChange={(e) => setManualInvoiceNo(e.target.value)}
                    placeholder="e.g. INV-MILL-1029 (or auto)"
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-xs outline-none focus:border-[#12833C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Inward Date</label>
                  <input
                    type="text"
                    disabled
                    value={new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                    className="w-full p-2.5 border border-slate-200 bg-slate-50 rounded-xl text-slate-500 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Payment Mode</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white text-xs outline-none focus:border-[#12833C]"
                  >
                    <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              {/* Financial Inputs: Grand Total & Amount Paid */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Grand Total (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={inwardGrandTotal}
                    onChange={(e) => setInwardGrandTotal(parseFloat(e.target.value) || 0)}
                    placeholder="Enter bill total"
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono font-black text-base text-[#17212B] outline-none focus:border-[#12833C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Amount Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    max={inwardGrandTotal}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                    placeholder="Amount paid"
                    className="w-full p-2.5 border border-slate-300 rounded-xl font-mono font-bold text-base text-emerald-800 outline-none focus:border-[#12833C]"
                  />
                </div>
              </div>

              {/* Balance & Status Summary */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-600">Balance Due:</span>
                  <span className={`font-mono font-black text-sm ${balanceDue > 0 ? 'text-[#C73535]' : 'text-emerald-700'}`}>
                    ₹{balanceDue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                  <span className="font-bold text-slate-600">Payment Status:</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      paymentStatus === 'Paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : paymentStatus === 'Partial'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {paymentStatus}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-600 rounded-xl font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl font-black shadow-md shadow-slate-900/20 cursor-pointer transition"
                >
                  Save Inward
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
