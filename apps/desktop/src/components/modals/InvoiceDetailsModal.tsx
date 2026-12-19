import React from 'react'
import {
  X,
  Printer,
  FileText,
  Calendar,
  User,
  Phone,
  CreditCard,
  RotateCcw,
  Tag,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react'
import { Sale, usePosStore } from '../../stores/posStore'
import { CopyableInvoice } from '../common/CopyableInvoice'
import { toast } from 'sonner'

interface InvoiceDetailsModalProps {
  sale: Sale | null
  isOpen: boolean
  onClose: () => void
  onPrintDuplicate: (sale: Sale) => void
  onStartReturn: (sale: Sale) => void
}

export const InvoiceDetailsModal: React.FC<InvoiceDetailsModalProps> = ({
  sale,
  isOpen,
  onClose,
  onPrintDuplicate,
  onStartReturn,
}) => {
  const { returns, exchanges } = usePosStore()

  if (!isOpen || !sale) return null

  // Find linked returns or exchanges
  const linkedReturns = returns.filter((r) => r.originalInvoiceNo === sale.invoiceNo)
  const linkedExchanges = exchanges.filter((e) => e.originalInvoiceNo === sale.invoiceNo)

  const isReturned = sale.status === 'Returned' || sale.returnStatus === 'Fully Returned'
  const isCancelled = sale.status === 'Cancelled'
  const canReturn = !isReturned && !isCancelled

  const statusBadgeColor = () => {
    switch (sale.status) {
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200'
      case 'Partially Returned':
        return 'bg-amber-50 text-amber-700 border-amber-200'
      case 'Returned':
        return 'bg-purple-50 text-purple-700 border-purple-200'
      case 'Cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200'
      case 'Converted':
        return 'bg-blue-50 text-blue-700 border-blue-200'
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200'
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0D1117] text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E2530] border border-[#2D3848] flex items-center justify-center text-[#C9A45A]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">
                  Invoice Details — {sale.invoiceNo}
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                    sale.billingMode === 'Estimate'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  }`}
                >
                  {sale.billingMode === 'Estimate' ? 'Counter Estimate' : 'GST Tax Invoice'}
                </span>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${statusBadgeColor()}`}
                >
                  {sale.status}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Alan Men's Wear • Terminal 01 • Cashier: {sale.cashierName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E2530] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F8FAFC]">
          {/* Top Quick Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#0A4D3C]" /> Date & Time
              </span>
              <p className="text-sm font-semibold text-slate-800 mt-1">{sale.date}</p>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#0A4D3C]" /> Customer
              </span>
              <p className="text-sm font-semibold text-slate-800 mt-1">{sale.customerName}</p>
              {sale.customerPhone && (
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" /> {sale.customerPhone}
                </p>
              )}
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#0A4D3C]" /> Payment Mode
              </span>
              <p className="text-sm font-bold text-slate-800 mt-1">{sale.paymentMethod}</p>
              {sale.splitDetails && (
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Cash: ₹{sale.splitDetails.cash} | UPI: ₹{sale.splitDetails.upi} | Card: ₹{sale.splitDetails.card}
                </p>
              )}
            </div>
          </div>

          {/* Sold Items Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Sold Garments & Items ({sale.items.reduce((s, i) => s + i.qty, 0)} pcs)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/40">
                    <th className="py-2.5 px-3 font-semibold">Product</th>
                    <th className="py-2.5 px-3 font-semibold">SKU / Barcode</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Size</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Color</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Qty</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Unit Price</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Discount</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {sale.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60 transition">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {item.productName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700">
                          {item.variantSize || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">
                        {item.color || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-800">
                        {item.qty}
                      </td>
                      <td className="py-2.5 px-3 text-right">₹{item.price.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-600">
                        {item.discount > 0 ? `-₹${item.discount}` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        ₹{item.total.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pricing & GST Breakdown */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 text-xs text-slate-600">
                <p>
                  <strong className="text-slate-700">GST Registration:</strong> 33AABCS1234F1Z5
                </p>
                <p>
                  <strong className="text-slate-700">Counter:</strong> Counter 01 (Main Terminal)
                </p>
                {sale.notes && (
                  <p className="italic text-slate-500">
                    <strong className="text-slate-700 not-italic">Notes:</strong> {sale.notes}
                  </p>
                )}
              </div>

              <div className="w-full sm:w-64 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>₹{sale.subtotal.toLocaleString('en-IN')}</span>
                </div>
                {sale.itemDiscountTotal > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Item Discounts:</span>
                    <span>-₹{sale.itemDiscountTotal.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {sale.billDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Bill Discount:</span>
                    <span>-₹{sale.billDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST / Tax:</span>
                  <span>₹{sale.taxTotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#0A4D3C] pt-2 border-t border-slate-200">
                  <span>Net Grand Total:</span>
                  <span>₹{sale.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Linked Returns & Exchanges (Audit Trail) */}
          {(linkedReturns.length > 0 || linkedExchanges.length > 0) && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                Previous Returns & Exchanges Linked to this Bill
              </h4>
              <div className="space-y-2 text-xs">
                {linkedReturns.map((ret) => (
                  <div
                    key={ret.id}
                    className="flex items-center justify-between bg-white/80 p-2.5 rounded-lg border border-amber-200/80"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{ret.returnNo}</span>
                      <span className="text-slate-500 ml-2">({ret.date})</span>
                      <span className="text-amber-700 font-medium ml-2">
                        — {ret.reason} [{ret.action}]
                      </span>
                    </div>
                    <span className="font-bold text-rose-600">
                      Refunded: ₹{ret.totalRefund.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
                {linkedExchanges.map((exc) => (
                  <div
                    key={exc.id}
                    className="flex items-center justify-between bg-white/80 p-2.5 rounded-lg border border-amber-200/80"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{exc.exchangeNo}</span>
                      <span className="text-slate-500 ml-2">({exc.date})</span>
                      <span className="text-slate-700 ml-2">
                        Exchanged {exc.returnedItem.productName} ({exc.returnedItem.variantSize}) for{' '}
                        {exc.replacementItem.productName} ({exc.replacementItem.variantSize})
                      </span>
                    </div>
                    <span className="font-bold text-emerald-700">
                      {exc.priceDifference > 0
                        ? `Collected: +₹${exc.priceDifference}`
                        : exc.priceDifference < 0
                        ? `Refunded: -₹${Math.abs(exc.priceDifference)}`
                        : 'Even Exchange (₹0)'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onPrintDuplicate(sale)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              Print Duplicate Bill
            </button>

            {canReturn && (
              <button
                onClick={() => {
                  onClose()
                  onStartReturn(sale)
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#0A4D3C] hover:bg-[#083E30] text-white shadow-sm transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#C9A45A]" />
                Process Return / Exchange
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
