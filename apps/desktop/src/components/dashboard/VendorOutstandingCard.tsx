import React from 'react'
import { Truck, ArrowRight } from 'lucide-react'
import { vendorOutstandingData } from '../../data/dashboardData'

interface VendorOutstandingCardProps {
  onViewDues: () => void
}

export const VendorOutstandingCard: React.FC<VendorOutstandingCardProps> = ({
  onViewDues,
}) => {
  return (
    <div className="pos-card p-4.5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-[#C73535] flex items-center justify-center shrink-0">
            <Truck className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#17212B]">Vendor Outstanding</h4>
            <span className="text-[11px] text-[#64748B]">
              {vendorOutstandingData.vendorCount} Vendors • {vendorOutstandingData.invoiceCount} Invoices
            </span>
          </div>
        </div>
      </div>

      <div className="my-2.5">
        <div className="text-[24px] font-extrabold text-[#C73535] num-tabular">
          ₹{vendorOutstandingData.totalAmount.toLocaleString('en-IN')}
        </div>
        <div className="text-[11px] text-[#94A3B8] font-medium">
          Total pending vendor payments
        </div>
      </div>

      <div>
        <button
          onClick={onViewDues}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#FFF8EC] hover:bg-[#FCEFD9] border border-[#F2DEB9] text-[#B88728] text-xs font-bold transition-all cursor-pointer group"
        >
          <span>View Dues</span>
          <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>
    </div>
  )
}
