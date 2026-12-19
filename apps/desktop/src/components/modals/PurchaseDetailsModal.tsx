import React, { useState } from 'react'
import {
  X,
  Printer,
  Building2,
  Calendar,
  FileText,
  DollarSign,
  Package,
  Layers,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  AlertCircle,
  CreditCard,
  Barcode,
  ArrowRight,
  Download,
} from 'lucide-react'
import { PurchaseInward, usePosStore } from '../../stores/posStore'
import { CopyableInvoice } from '../common/CopyableInvoice'
import { toast } from 'sonner'

interface PurchaseDetailsModalProps {
  purchase: PurchaseInward | null
  isOpen: boolean
  onClose: () => void
}

export const PurchaseDetailsModal: React.FC<PurchaseDetailsModalProps> = ({
  purchase,
  isOpen,
  onClose,
}) => {
  const { vendors, recordPurchasePayment } = usePosStore()
  const [showPaymentForm, setShowPaymentForm] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState<number>(0)

  if (!isOpen || !purchase) return null

  const vendor = vendors.find((v) => v.id === purchase.vendorId)
  const totalItemsCount = purchase.items.reduce((sum, i) => sum + i.qty, 0)

  const handlePrint = () => {
    toast.success(`Printing Inward Voucher ${purchase.invoiceNo}`)
    window.print()
  }

  const handleExport = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      ['S.No,Product Name,Barcode,Size,Qty,Unit Price,GST %,Line Total']
        .concat(
          purchase.items.map(
            (i, idx) =>
              `${idx + 1},"${i.productName}",${i.barcode || '-'},${i.variantSize || 'Std'},${i.qty},${i.purchasePrice},${i.gstPercent}%,${i.total}`
          )
        )
        .join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `${purchase.invoiceNo}_details.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('Purchase report exported as CSV')
  }

  const handlePayBalance = (e: React.FormEvent) => {
    e.preventDefault()
    if (paymentAmount <= 0) return
    recordPurchasePayment(purchase.id, paymentAmount)
    toast.success(`Recorded payment of ₹${paymentAmount.toLocaleString('en-IN')}`)
    setShowPaymentForm(false)
    setPaymentAmount(0)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-300 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200">
        {/* MODAL HEADER */}
        <div className="p-4 sm:p-5 bg-[#0D1117] text-white flex items-center justify-between border-b border-[#26303D]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#C9A45A]/15 border border-[#C9A45A]/40 flex items-center justify-center text-[#E5BB59]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-wide text-white">
                  Purchase Inward Voucher
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                    purchase.status === 'Paid'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : purchase.status === 'Partial'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {purchase.status}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[#8EA8A3] mt-0.5 font-mono">
                <span>Invoice: {purchase.invoiceNo}</span>
                <span>•</span>
                <span>Date: {purchase.date}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              title="Print Inward Voucher"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#15463E] border border-[#2D3848] transition cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              onClick={handleExport}
              title="Export CSV"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#15463E] border border-[#2D3848] transition cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#15463E] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* MODAL BODY (Scrollable) */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-slate-800 text-xs">
          {/* 1. TOP CARDS: Vendor Profile & Financial Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Vendor Details */}
            <div className="pos-card p-4 border border-slate-200 bg-slate-50/60 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-500 font-bold uppercase text-[11px] mb-2 tracking-wider">
                <Building2 className="h-4 w-4 text-[#12833C]" />
                <span>Supplier / Mill Information</span>
              </div>
              <div className="text-base font-extrabold text-[#17212B] mb-1">
                {purchase.vendorName}
              </div>
              <div className="space-y-1 text-slate-600">
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-slate-400">GSTIN:</span>
                  <span className="font-bold text-[#17212B]">
                    {purchase.vendorGstin || vendor?.gstin || 'Not Specified'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3 w-3 text-slate-400" />
                  <span>{purchase.vendorPhone || vendor?.phone || '+91 98200 11223'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-3 w-3 text-slate-400 shrink-0 mt-0.5" />
                  <span className="truncate">
                    {vendor?.address || 'Textile Park, Industrial Area'}
                  </span>
                </div>
              </div>
            </div>

            {/* Inward & Settlement Summary */}
            <div className="pos-card p-4 border border-slate-200 bg-slate-50/60 rounded-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-slate-500 font-bold uppercase text-[11px] mb-2 tracking-wider">
                  <span className="flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-[#C9A45A]" />
                    <span>Settlement & ITC Ledger</span>
                  </span>
                  <span className="text-emerald-700 font-mono font-bold">
                    {purchase.paymentMethod || 'NEFT / RTGS'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Total Invoiced
                    </span>
                    <div className="text-base font-black text-[#17212B] num-tabular">
                      ₹{purchase.grandTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Paid to Date
                    </span>
                    <div className="text-base font-black text-[#12833C] num-tabular">
                      ₹{purchase.paidAmount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Balance Due
                    </span>
                    <div className="text-base font-black text-[#C73535] num-tabular">
                      ₹{purchase.balanceDue.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {purchase.balanceDue > 0 && !showPaymentForm && (
                <div className="mt-3 pt-2 border-t border-slate-200 flex justify-end">
                  <button
                    onClick={() => {
                      setPaymentAmount(purchase.balanceDue)
                      setShowPaymentForm(true)
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#111827] hover:bg-[#1F2937] text-white rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    <span>Record Payment</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Inline Payment Form */}
          {showPaymentForm && (
            <form
              onSubmit={handlePayBalance}
              className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="font-semibold text-amber-900">
                  Pay outstanding balance of ₹{purchase.balanceDue.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="number"
                  min="1"
                  max={purchase.balanceDue}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-32 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold font-mono outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-lg text-xs font-bold cursor-pointer transition"
                >
                  Confirm Pay
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm(false)}
                  className="px-2 py-1.5 text-slate-500 hover:text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* 2. ITEM DETAILS TABLE */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-[#17212B] uppercase tracking-wider flex items-center gap-1.5">
                <Package className="h-4 w-4 text-[#12833C]" />
                <span>Goods Received Breakdown ({purchase.items.length} SKUs • {totalItemsCount} pieces)</span>
              </h4>
              <span className="text-[11px] font-semibold text-slate-500">
                All units credited to inventory
              </span>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0D1117] text-white font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-12">#</th>
                    <th className="py-2.5 px-3">Item Description</th>
                    <th className="py-2.5 px-3 font-mono">Barcode / SKU</th>
                    <th className="py-2.5 px-3 text-center">Variant / Size</th>
                    <th className="py-2.5 px-3 text-center">Qty (pcs)</th>
                    <th className="py-2.5 px-3 text-right">Unit Rate</th>
                    <th className="py-2.5 px-3 text-right">GST %</th>
                    <th className="py-2.5 px-3 text-right">Tax (₹)</th>
                    <th className="py-2.5 px-3 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {purchase.items.map((item, idx) => {
                    const lineSubtotal = item.qty * item.purchasePrice
                    const lineTax = (lineSubtotal * item.gstPercent) / 100

                    return (
                      <tr key={idx} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-3 text-center font-mono text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 font-bold text-[#17212B]">
                          {item.productName}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-600 font-semibold">
                          {item.barcode || item.sku || 'TSH1001'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono font-bold text-[11px] border border-slate-200">
                            {item.variantSize || 'Standard'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-bold font-mono text-emerald-800">
                          {item.qty} pcs
                        </td>
                        <td className="py-3 px-3 text-right font-mono num-tabular">
                          ₹{item.purchasePrice.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-500">
                          {item.gstPercent}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600 num-tabular">
                          ₹{Math.round(lineTax).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-[#17212B] num-tabular">
                          ₹{Math.round(item.total).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-[#17212B]">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 text-right text-slate-600">
                      Total Goods Received:
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-extrabold text-[#12833C]">
                      {totalItemsCount} pcs
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      ₹{purchase.subtotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500 text-[11px]">
                      ITC GST:
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      ₹{purchase.tax.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-base font-black text-[#12833C]">
                      ₹{purchase.grandTotal.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 3. NOTES & AUDIT TRAIL */}
          {purchase.notes && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-600">
              <span className="font-bold text-slate-700">Inward Consignment Notes: </span>
              <span>{purchase.notes}</span>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-slate-900" />
            <span>Alan Inventory Inward Ledger • Verified & Signed</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Slip</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#0D1117] hover:bg-[#1E2633] text-white rounded-xl font-bold transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
