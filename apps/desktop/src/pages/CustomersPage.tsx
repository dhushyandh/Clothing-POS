import React, { useState } from 'react'
import {
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  Award,
  ShoppingBag,
  Edit2,
  Trash2,
  X,
  History,
  Receipt,
  FileText,
} from 'lucide-react'
import { usePosStore, Customer, Sale } from '../stores/posStore'
import { CopyableInvoice } from '../components/common/CopyableInvoice'
import { ReceiptPreviewModal } from '../components/modals/ReceiptPreviewModal'

export const CustomersPage: React.FC = () => {
  const { customers, sales, addCustomer, updateCustomer, deleteCustomer } = usePosStore()

  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null)
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<Sale | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
  })

  const openAddModal = () => {
    setEditingCustomer(null)
    setFormData({ name: '', phone: '', email: '', address: '' })
    setIsModalOpen(true)
  }

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c)
    setFormData({
      name: c.name,
      phone: c.phone,
      email: c.email || '',
      address: c.address || '',
    })
    setIsModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingCustomer) {
      updateCustomer(editingCustomer.id, formData)
    } else {
      addCustomer(formData)
    }
    setIsModalOpen(false)
  }

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.email && c.email.toLowerCase().includes(search.toLowerCase()))
  )

  const totalSpentAll = customers.reduce((sum, c) => sum + c.totalSpent, 0)
  const totalLoyaltyPoints = customers.reduce((sum, c) => sum + c.loyaltyPoints, 0)

  // Bills for history modal
  const customerBills = historyCustomer
    ? sales.filter((s) => s.customerId === historyCustomer.id || s.customerPhone === historyCustomer.phone)
    : []

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Customer Profiles & Loyalty
          </h2>
          <p className="text-xs text-[#64748B]">
            Maintain shopper purchase history, repeat visit metrics, and loyalty rewards
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Registered Shoppers</span>
          <div className="text-2xl font-extrabold text-[#17212B] num-tabular mt-1">
            {customers.length}
          </div>
          <span className="text-[11px] text-slate-400">Total repeat profiles</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Customer Lifetime Value</span>
          <div className="text-2xl font-extrabold text-[#12833C] num-tabular mt-1">
            ₹{totalSpentAll.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400">Cumulative store revenue from registered users</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Active Loyalty Points</span>
          <div className="text-2xl font-extrabold text-[#C9A45A] num-tabular mt-1">
            {totalLoyaltyPoints}
          </div>
          <span className="text-[11px] text-amber-600 font-semibold">1 pt earned per ₹50 spent</span>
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
            placeholder="Search customer by name, mobile number..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-[#12833C]"
          />
        </div>
      </div>

      {/* Customer Table */}
      <div className="pos-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
              <tr>
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3 text-center">Visits</th>
                <th className="py-3 px-3 text-right">Lifetime Spent</th>
                <th className="py-3 px-3 text-center">Loyalty Points</th>
                <th className="py-3 px-3 text-center">Last Purchase</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#17212B] text-sm">{c.name}</div>
                    {c.address && (
                      <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                        {c.address}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-mono text-[#17212B] font-semibold">{c.phone}</div>
                    {c.email && <div className="text-[11px] text-slate-400">{c.email}</div>}
                  </td>
                  <td className="py-3 px-3 text-center font-mono text-slate-700 font-bold">
                    {c.totalVisits}
                  </td>
                  <td className="py-3 px-3 text-right num-tabular font-extrabold text-[#12833C]">
                    ₹{c.totalSpent.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold font-mono">
                      {c.loyaltyPoints} pts
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center text-slate-500">{c.lastVisit}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setHistoryCustomer(c)}
                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-[11px] font-bold text-slate-700 flex items-center gap-1"
                        title="View Purchase History"
                      >
                        <History className="h-3 w-3" />
                        <span>History</span>
                      </button>
                      <button
                        onClick={() => openEditModal(c)}
                        className="p-1 hover:bg-slate-100 text-slate-600 rounded"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete customer profile for ${c.name}?`)) deleteCustomer(c.id)
                        }}
                        className="p-1 hover:bg-rose-50 text-slate-400 hover:text-[#C73535] rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingCustomer ? 'Edit Customer Profile' : 'Register New Customer'}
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
                <label className="font-bold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Aravind Kumar"
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Mobile Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="e.g. 9840123456"
                  className="w-full p-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Email Address</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="e.g. aravind@gmail.com"
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Address / City</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Residential address or locality..."
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111827] hover:bg-[#1F2937] text-white font-bold rounded-lg shadow-sm"
                >
                  {editingCustomer ? 'Save Profile' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Purchase History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 bg-[#11161D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Purchase History</h3>
                <p className="text-[11px] text-slate-400">
                  {historyCustomer.name} • {historyCustomer.phone}
                </p>
              </div>
              <button
                onClick={() => setHistoryCustomer(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {customerBills.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No previous purchases recorded for this customer yet.
                </div>
              ) : (
                customerBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <CopyableInvoice invoiceNo={bill.invoiceNo} />
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">{bill.date}</span>
                        <button
                          onClick={() => setSelectedSaleForReceipt(bill)}
                          className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-[10px] cursor-pointer"
                        >
                          View Receipt
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200">
                      {bill.items.map((i, idx) => (
                        <div key={idx} className="py-1 flex justify-between text-slate-700">
                          <span>
                            {i.productName} ({i.barcode || i.sku}) x {i.qty}
                          </span>
                          <span className="font-mono font-semibold">₹{i.total}</span>
                        </div>
                      ))}
                    </div>

                    {/* Savings & Gifts Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] pt-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          ✔ PAID [{bill.paymentMethod}]
                        </span>
                        {(bill.totalSavings || (bill.itemDiscountTotal + bill.billDiscount) > 0) && (
                          <span className="text-emerald-700 font-bold">
                            Savings: ₹{(bill.totalSavings || (bill.itemDiscountTotal + bill.billDiscount)).toFixed(0)}
                          </span>
                        )}
                      </div>

                      {bill.status === 'Returned' && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                          RETURNED
                        </span>
                      )}
                    </div>

                    {(bill.claimedGift || bill.giftItemAllocated) && (
                      <div className="p-1 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[10px]">
                        🎁 Gift Claimed: {bill.claimedGift || bill.giftItemAllocated}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200 flex justify-between font-extrabold text-sm text-[#17212B]">
                      <span>Grand Total:</span>
                      <span className="num-tabular text-[#12833C]">
                        ₹{bill.grandTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setHistoryCustomer(null)}
                className="px-4 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bill Receipt Preview Modal */}
      <ReceiptPreviewModal
        isOpen={!!selectedSaleForReceipt}
        transaction={selectedSaleForReceipt}
        onClose={() => setSelectedSaleForReceipt(null)}
      />
    </div>
  )
}
