import React from 'react'
import { ArrowUpRight, ReceiptText } from 'lucide-react'
import { Transaction } from '../../types/dashboard'
import { usePosStore } from '../../stores/posStore'
import { CopyableInvoice } from '../common/CopyableInvoice'

interface RecentTransactionsProps {
  onViewAll: () => void
  onSelectTransaction: (tx: any) => void
}

export const RecentTransactionsTable: React.FC<RecentTransactionsProps> = ({
  onViewAll,
  onSelectTransaction,
}) => {
  const { sales } = usePosStore()

  const getBadgeStyle = (method: string) => {
    switch (method) {
      case 'UPI':
        return 'bg-purple-50 text-purple-700 border-purple-200'
      case 'Card':
        return 'bg-sky-50 text-sky-700 border-sky-200'
      case 'Cash':
        return 'bg-amber-50 text-amber-800 border-amber-200'
      default:
        return 'bg-stone-50 text-stone-700 border-stone-200'
    }
  }

  return (
    <div className="pos-card p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F6F0E6] border border-[#EAE2D6] text-[#B88246] flex items-center justify-center">
            <ReceiptText className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#1A1411]">Recent Transactions</h3>
            <span className="text-[11px] text-[#6E655D]">Tap invoice to view or reprint</span>
          </div>
        </div>

        <button
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#9C6C38] hover:text-[#1A1411] transition-colors cursor-pointer group"
        >
          <span>View All</span>
          <ArrowUpRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E7E9ED] text-[#64748B] font-semibold">
              <th className="pb-2.5 font-medium">Invoice No.</th>
              <th className="pb-2.5 font-medium">Customer</th>
              <th className="pb-2.5 font-medium text-right">Amount</th>
              <th className="pb-2.5 font-medium text-center">Payment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F6]">
            {sales.slice(0, 5).map((tx) => (
              <tr
                key={tx.id}
                onClick={() => onSelectTransaction(tx)}
                className="hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
              >
                <td className="py-2.5 font-mono font-medium text-[#17212B]">
                  <CopyableInvoice invoiceNo={tx.invoiceNo} />
                </td>
                <td className="py-2.5 text-[#17212B] font-medium">
                  {tx.customerName}
                </td>
                <td className="py-2.5 text-right font-bold text-[#17212B] num-tabular">
                  ₹{tx.grandTotal.toLocaleString('en-IN')}
                </td>
                <td className="py-2.5 text-center">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold border ${getBadgeStyle(
                      tx.paymentMethod
                    )}`}
                  >
                    {tx.paymentMethod}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
