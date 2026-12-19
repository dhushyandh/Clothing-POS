import React from 'react'
import { X, Building2, Phone, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react'
import { vendorOutstandingData } from '../../data/dashboardData'

interface VendorDuesModalProps {
  isOpen: boolean
  onClose: () => void
}

export const VendorDuesModal: React.FC<VendorDuesModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#11161D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#E5BB59]" />
            <div>
              <h3 className="text-sm font-bold">Vendor Outstanding Dues</h3>
              <p className="text-[11px] text-slate-400">
                Pending manufacturer and mill balances
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Banner */}
        <div className="p-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-rose-800">
              Total Outstanding:
            </span>
            <div className="text-2xl font-extrabold text-[#C73535] num-tabular">
              ₹{vendorOutstandingData.totalAmount.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="text-right text-xs text-rose-700">
            <div>{vendorOutstandingData.vendorCount} Vendors</div>
            <div>{vendorOutstandingData.invoiceCount} Unsettled Invoices</div>
          </div>
        </div>

        {/* Vendors List */}
        <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto">
          {vendorOutstandingData.vendors.map((ven) => (
            <div
              key={ven.id}
              className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 transition bg-slate-50 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#17212B] truncate">
                  {ven.name}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                  <span className="flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    {ven.phone}
                  </span>
                  <span>•</span>
                  <span>Invoice: {ven.invoiceNo}</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-amber-700 font-medium mt-1">
                  <Calendar className="h-3 w-3" />
                  Due by: {ven.dueDate}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-base font-extrabold text-[#C73535] num-tabular">
                  ₹{ven.dueAmount.toLocaleString('en-IN')}
                </div>
                <button
                  onClick={() => alert(`Record payment for ${ven.name}`)}
                  className="mt-1.5 px-3 py-1 bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-bold rounded shadow-sm transition"
                >
                  Pay Now
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-100 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
