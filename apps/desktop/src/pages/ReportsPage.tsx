import React, { useState } from 'react'
import {
  BarChart3,
  Download,
  Calendar,
  FileSpreadsheet,
  Receipt,
  DollarSign,
  TrendingUp,
} from 'lucide-react'
import { usePosStore } from '../stores/posStore'

export const ReportsPage: React.FC = () => {
  const { sales, purchases, products } = usePosStore()

  const [datePeriod, setDatePeriod] = useState<'today' | 'week' | 'month'>('today')

  // Financial aggregations
  const totalGrossSales = sales.reduce((acc, s) => acc + s.grandTotal, 0)
  const totalTaxCollected = sales.reduce((acc, s) => acc + s.taxTotal, 0)
  const totalBillsCount = sales.length

  const cashSales = sales.filter((s) => s.paymentMethod === 'Cash').reduce((acc, s) => acc + s.grandTotal, 0)
  const upiSales = sales.filter((s) => s.paymentMethod === 'UPI').reduce((acc, s) => acc + s.grandTotal, 0)
  const cardSales = sales.filter((s) => s.paymentMethod === 'Card').reduce((acc, s) => acc + s.grandTotal, 0)

  // GST Breakdown (half CGST, half SGST for intra-state retail sales in India)
  const cgst = totalTaxCollected / 2
  const sgst = totalTaxCollected / 2

  const handleExportCSV = () => {
    const headers = ['Invoice No', 'Date', 'Customer', 'Items Count', 'Payment Mode', 'Tax', 'Grand Total']
    const rows = sales.map((s) => [
      s.invoiceNo,
      s.date,
      `"${s.customerName}"`,
      s.items.length,
      s.paymentMethod,
      s.taxTotal.toFixed(2),
      s.grandTotal.toFixed(2),
    ])

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `Alan-Sales-Report-${Date.now()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1720px] mx-auto animate-in fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Reports, GST Audit & Analytics
          </h2>
          <p className="text-xs text-[#64748B]">
            Financial statements, GST return calculations, payment reconciliations, and register closing
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111827] hover:bg-[#1F2937] text-white rounded-xl text-xs font-bold shadow-md shadow-slate-900/20 transition cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>Export Sales CSV</span>
        </button>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Gross Revenue</span>
          <div className="text-2xl font-extrabold text-[#17212B] num-tabular mt-1">
            ₹{totalGrossSales.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">{totalBillsCount} total completed bills</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Total GST Output Tax</span>
          <div className="text-2xl font-extrabold text-[#12833C] num-tabular mt-1">
            ₹{totalTaxCollected.toFixed(2)}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">Eligible output liability</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Average Order Value (AOV)</span>
          <div className="text-2xl font-extrabold text-[#C9A45A] num-tabular mt-1">
            ₹{totalBillsCount > 0 ? Math.round(totalGrossSales / totalBillsCount).toLocaleString('en-IN') : 0}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">Per billed transaction</span>
        </div>

        <div className="pos-card p-4">
          <span className="text-xs text-slate-500 font-medium">Total Procurement Outflow</span>
          <div className="text-2xl font-extrabold text-[#64748B] num-tabular mt-1">
            ₹{purchases.reduce((acc, p) => acc + p.grandTotal, 0).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">Garment purchase stock</span>
        </div>
      </div>

      {/* Section 1: GST Tax Audit Summary */}
      <div className="pos-card p-5">
        <h3 className="text-sm font-bold text-[#17212B] mb-3 flex items-center gap-2">
          <Receipt className="h-4 w-4 text-[#12833C]" />
          <span>GST Statutory Filing Summary (Intra-state Retail)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs text-slate-500 font-medium">CGST (Central Tax)</span>
            <div className="text-xl font-extrabold text-[#17212B] num-tabular mt-1">
              ₹{cgst.toFixed(2)}
            </div>
            <span className="text-[11px] text-slate-400">50% of Output GST</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs text-slate-500 font-medium">SGST (State Tax)</span>
            <div className="text-xl font-extrabold text-[#17212B] num-tabular mt-1">
              ₹{sgst.toFixed(2)}
            </div>
            <span className="text-[11px] text-slate-400">50% of Output GST</span>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-xs text-emerald-900 font-bold">Total GST Remittance</span>
            <div className="text-xl font-extrabold text-[#12833C] num-tabular mt-1">
              ₹{totalTaxCollected.toFixed(2)}
            </div>
            <span className="text-[11px] text-emerald-700">Combined CGST + SGST</span>
          </div>
        </div>
      </div>

      {/* Section 2: Cashier Register Closing Reconciliation */}
      <div className="pos-card p-5">
        <h3 className="text-sm font-bold text-[#17212B] mb-3 flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-[#C9A45A]" />
          <span>Daily Cash Drawer & Payment Reconciliation</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="flex items-center justify-between text-amber-900 font-bold">
              <span>Cash in Register Drawer</span>
              <span className="font-mono text-base font-black">₹{cashSales.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">Physical currency to reconcile at closing</span>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center justify-between text-emerald-900 font-bold">
              <span>UPI Payments (QR / Soundbox)</span>
              <span className="font-mono text-base font-black">₹{upiSales.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">Direct bank settlements</span>
          </div>

          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
            <div className="flex items-center justify-between text-blue-900 font-bold">
              <span>Card POS Swipes</span>
              <span className="font-mono text-base font-black">₹{cardSales.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">Credit & Debit swipe terminal</span>
          </div>
        </div>
      </div>
    </div>
  )
}
