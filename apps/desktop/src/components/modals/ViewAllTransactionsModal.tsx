import React, { useState } from 'react'
import { X, Search, Filter, Printer, Download, Calendar } from 'lucide-react'
import { Transaction } from '../../types/dashboard'
import { usePosStore } from '../../stores/posStore'
import { CopyableInvoice } from '../common/CopyableInvoice'

interface ViewAllTransactionsModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectTransaction: (tx: any) => void
}

export const ViewAllTransactionsModal: React.FC<ViewAllTransactionsModalProps> = ({
  isOpen,
  onClose,
  onSelectTransaction,
}) => {
  const { sales } = usePosStore()
  const [filterMethod, setFilterMethod] = useState<string>('all')
  const [search, setSearch] = useState('')

  if (!isOpen) return null

  const filtered = sales.filter((tx) => {
    const matchesMethod =
      filterMethod === 'all' || tx.paymentMethod.toLowerCase() === filterMethod.toLowerCase()
    const matchesSearch =
      tx.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
      tx.customerName.toLowerCase().includes(search.toLowerCase())
    return matchesMethod && matchesSearch
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#11161D] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">All Completed Store Invoices</h3>
            <p className="text-[11px] text-slate-400">
              Tap any invoice number to copy to clipboard • Reprint & WhatsApp dispatch
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice number or customer name..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:border-[#12833C]"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">Mode:</span>
            {['all', 'UPI', 'Card', 'Cash'].map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMethod(mode)}
                className={`px-2.5 py-1 rounded text-xs font-semibold capitalize transition ${
                  filterMethod === mode
                    ? 'bg-[#12833C] text-white'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Invoices Table */}
        <div className="p-4 overflow-y-auto max-h-[460px]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-semibold pb-2">
                <th className="pb-2">Invoice No.</th>
                <th className="pb-2">Date & Time</th>
                <th className="pb-2">Customer</th>
                <th className="pb-2 text-center">Items</th>
                <th className="pb-2 text-right">Amount</th>
                <th className="pb-2 text-center">Payment</th>
                <th className="pb-2 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((tx) => (
                <tr
                  key={tx.id}
                  className="hover:bg-slate-50 transition cursor-pointer"
                  onClick={() => onSelectTransaction(tx)}
                >
                  <td className="py-2.5">
                    <CopyableInvoice invoiceNo={tx.invoiceNo} />
                  </td>
                  <td className="py-2.5 text-slate-600">{tx.date}</td>
                  <td className="py-2.5 font-medium text-slate-900">
                    {tx.customerName}
                  </td>
                  <td className="py-2.5 text-center text-slate-600">
                    {tx.items.length} pcs
                  </td>
                  <td className="py-2.5 text-right font-extrabold text-[#17212B] num-tabular">
                    ₹{tx.grandTotal.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        tx.paymentMethod === 'UPI'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : tx.paymentMethod === 'Card'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {tx.paymentMethod}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectTransaction(tx)
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#12833C] p-1 rounded"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-xs">
          <span className="text-slate-600">
            Showing {filtered.length} completed bills
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
