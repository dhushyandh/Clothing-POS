import React, { useState } from 'react'
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  FileText,
  DollarSign,
  Edit2,
  Trash2,
  X,
  CreditCard,
  History,
  Eye,
  Package,
} from 'lucide-react'
import { usePosStore, Vendor, PurchaseInward } from '../stores/posStore'
import { PurchaseDetailsModal } from '../components/modals/PurchaseDetailsModal'
import { CopyableInvoice } from '../components/common/CopyableInvoice'

export const VendorsPage: React.FC = () => {
  const { vendors, purchases, addVendor, updateVendor, deleteVendor, recordVendorPayment } = usePosStore()

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null)
  const [historyVendor, setHistoryVendor] = useState<Vendor | null>(null)
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseInward | null>(null)

  // Payment dialog state
  const [paymentVendor, setPaymentVendor] = useState<Vendor | null>(null)
  const [paymentAmount, setPaymentAmount] = useState<number>(0)

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    gstin: '',
    address: '',
  })

  const openAddModal = () => {
    setEditingVendor(null)
    setFormData({
      name: '',
      phone: '',
      email: '',
      gstin: '',
      address: '',
    })
    setIsModalOpen(true)
  }

  const openEditModal = (v: Vendor) => {
    setEditingVendor(v)
    setFormData({
      name: v.name,
      phone: v.phone,
      email: v.email || '',
      gstin: v.gstin,
      address: v.address,
    })
    setIsModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingVendor) {
      updateVendor(editingVendor.id, formData)
    } else {
      addVendor(formData)
    }
    setIsModalOpen(false)
  }

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault()
    if (!paymentVendor || paymentAmount <= 0) return

    recordVendorPayment(paymentVendor.id, paymentAmount)
    setPaymentVendor(null)
    setPaymentAmount(0)
  }

  const filteredVendors = vendors.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.phone.includes(search) ||
      v.gstin.toLowerCase().includes(search.toLowerCase())
  )

  const totalOutstanding = vendors.reduce((acc, v) => acc + v.outstandingBalance, 0)
  const totalPurchasesAll = vendors.reduce((acc, v) => acc + v.totalPurchases, 0)

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Vendor & Supplier Directory
          </h2>
          <p className="text-xs text-[#64748B]">
            Track garment manufacturers, outstanding balances, and disburse payments
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Vendor</span>
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Registered Vendors</span>
          <div className="text-2xl font-extrabold text-[#17212B] num-tabular mt-1">
            {vendors.length}
          </div>
          <span className="text-[11px] text-slate-400">Garment mills & suppliers</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Total Pending Dues</span>
          <div className="text-2xl font-extrabold text-[#C73535] num-tabular mt-1">
            ₹{totalOutstanding.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-rose-600 font-semibold">Payable against inward bills</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Lifetime Procurement</span>
          <div className="text-2xl font-extrabold text-[#12833C] num-tabular mt-1">
            ₹{totalPurchasesAll.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Total volume ordered</span>
        </div>
      </div>

      {/* Search */}
      <div className="pos-card p-3 flex items-center justify-between">
        <div className="relative w-80">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor by name, phone, GSTIN..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#12833C]"
          />
        </div>
      </div>

      {/* Vendors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredVendors.map((ven) => (
          <div
            key={ven.id}
            className="pos-card p-5 flex flex-col justify-between hover:border-[#12833C] transition"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#12833C] flex items-center justify-center font-bold">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#17212B]">{ven.name}</h3>
                    <span className="text-[10px] text-slate-400 font-mono">
                      GSTIN: {ven.gstin || 'Unregistered'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(ven)}
                    className="p-1.5 text-slate-400 hover:text-[#12833C]"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete vendor ${ven.name}?`)) deleteVendor(ven.id)
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1 text-xs text-slate-600 mt-3">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span className="font-mono">{ven.phone}</span>
                </div>
                {ven.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span className="truncate">{ven.email}</span>
                  </div>
                )}
                {ven.address && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate text-[11px] text-slate-500">{ven.address}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">
                  Outstanding Balance
                </span>
                <div className="text-base font-extrabold text-[#C73535] num-tabular">
                  ₹{ven.outstandingBalance.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setHistoryVendor(ven)}
                  title="View Purchase History from this Supplier"
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1"
                >
                  <History className="h-3.5 w-3.5 text-slate-500" />
                  <span>Purchases</span>
                </button>

                <button
                  onClick={() => {
                    setPaymentVendor(ven)
                    setPaymentAmount(ven.outstandingBalance)
                  }}
                  disabled={ven.outstandingBalance <= 0}
                  className="px-3 py-1.5 bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-bold rounded-lg shadow-xs transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingVendor ? 'Edit Vendor Details' : 'Register New Vendor / Mill'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Vendor / Mill Business Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Raymonds Fabric Mills"
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">GSTIN Number</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                    placeholder="27AAACR1234F1Z1"
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs font-mono uppercase"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Mill / Factory Address</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
                >
                  {editingVendor ? 'Save Changes' : 'Register Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {/* Purchase Details Sheet Modal */}
      <PurchaseDetailsModal
        purchase={selectedPurchase}
        isOpen={!!selectedPurchase}
        onClose={() => setSelectedPurchase(null)}
      />

      {/* Vendor Purchase History Modal */}
      {historyVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 bg-[#0D1117] text-white flex items-center justify-between border-b border-[#26303D]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#C9A45A]/20 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">{historyVendor.name} — Purchase History</h3>
                  <p className="text-[11px] text-[#8EA8A3]">
                    GSTIN: {historyVendor.gstin} • Lifetime Purchases: ₹{historyVendor.totalPurchases.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setHistoryVendor(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {purchases.filter((p) => p.vendorId === historyVendor.id).length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-semibold">No purchase records found for this vendor yet.</p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Invoice No</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3 text-center">Items Received</th>
                        <th className="py-2.5 px-3 text-right">Total (₹)</th>
                        <th className="py-2.5 px-3 text-right">Paid (₹)</th>
                        <th className="py-2.5 px-3 text-right">Due (₹)</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-3 text-center">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {purchases
                        .filter((p) => p.vendorId === historyVendor.id)
                        .map((pur) => (
                          <tr
                            key={pur.id}
                            onClick={() => setSelectedPurchase(pur)}
                            className="hover:bg-slate-50 transition cursor-pointer"
                          >
                            <td className="py-3 px-3 font-mono font-bold text-[#12833C]">
                              {pur.invoiceNo}
                            </td>
                            <td className="py-3 px-3 text-slate-600">{pur.date}</td>
                            <td className="py-3 px-3 text-center font-mono">
                              {pur.items.reduce((s, i) => s + i.qty, 0)} pcs ({pur.items.length} SKUs)
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#17212B] num-tabular">
                              ₹{pur.grandTotal.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-3 text-right text-emerald-700 font-bold num-tabular">
                              ₹{pur.paidAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#C73535] num-tabular">
                              ₹{pur.balanceDue.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  pur.status === 'Paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : pur.status === 'Partial'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                {pur.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedPurchase(pur)
                                }}
                                className="px-2 py-1 rounded bg-[#12833C] text-white text-[10px] font-bold"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Record Vendor Payment Modal */}
      {paymentVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-sm overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Record Vendor Payment</h3>
                <p className="text-[11px] text-slate-400">{paymentVendor.name}</p>
              </div>
              <button
                onClick={() => setPaymentVendor(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex justify-between items-center">
                <span className="text-xs font-semibold text-rose-800">Current Balance:</span>
                <span className="text-lg font-black text-[#C73535] font-mono">
                  ₹{paymentVendor.outstandingBalance.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Payment Amount Disbursed (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={paymentVendor.outstandingBalance}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded-lg text-base font-mono font-bold text-[#12833C]"
                />
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setPaymentVendor(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
