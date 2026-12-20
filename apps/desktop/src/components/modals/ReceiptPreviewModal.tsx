import React, { useState, useEffect } from 'react'
import { X, Printer, Check, MessageSquare, Send, Download, Gift } from 'lucide-react'
import { generateReceiptHtml } from '../../utils/receiptGenerator'
import { generateBarcodeSvg } from '../../utils/barcodeUtils'
import { openWhatsAppReceipt } from '../../utils/whatsapp'
import { CopyableInvoice } from '../common/CopyableInvoice'
import { usePosStore } from '../../stores/posStore'
import alanLogoImg from '../../assets/alan-logo.png'
import { toast } from 'sonner'

interface ReceiptPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  transaction: any | null
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  isOpen,
  onClose,
  transaction,
}) => {
  const { settings } = usePosStore()
  const [widthMm, setWidthMm] = useState<58 | 80>(settings?.printerWidth || 80)
  const [isPrinting, setIsPrinting] = useState(false)
  const [printSuccess, setPrintSuccess] = useState(false)
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
  const [whatsAppSuccess, setWhatsAppSuccess] = useState(false)
  const [customPhone, setCustomPhone] = useState('')

  useEffect(() => {
    if (settings?.printerWidth) {
      setWidthMm(settings.printerWidth)
    }
  }, [settings?.printerWidth])

  if (!isOpen || !transaction) return null

  const isElectron = typeof window !== 'undefined' && 'electronAPI' in window

  const storeTitle = settings?.storeName || 'ALAN'
  const storeAddress = settings?.storeAddress || 'No. 42, Main Bazaar Road, Opp. City Clock Tower'
  const storePhone = settings?.storePhone || '+91 98400 98400'
  const storeGstin = settings?.gstin || '33AABCS1234F1Z5'
  const footerNotice = settings?.receiptFooter || 'Exchange Product Valid up to 3 Days from Billing Date.'

  const invoiceNum = transaction.invoiceNo || 'INV-004328'
  const displayAmount = transaction.grandTotal || transaction.amount || 0
  const isPaid = transaction.isPaid !== false
  const paidTimestamp = transaction.paidAt || transaction.timestamp || transaction.date || 'Today'
  const claimedGift = transaction.claimedGift || transaction.giftItemAllocated
  const visitCount = transaction.customerVisitsCount || 1
  const loyaltyPoints = transaction.customerLoyaltyPoints || 0
  const itemDiscount = transaction.itemDiscountTotal || 0
  const billDiscount = transaction.billDiscount || 0
  const couponDiscount = Number(transaction.couponDiscount || 0)

  const lineItems = transaction.items && transaction.items.length > 0
    ? transaction.items.map((i: any) => ({
        name: i.productName || i.name,
        qty: i.qty || 1,
        price: i.price || 0,
        mrp: i.mrp || Math.round((i.price || 0) * 1.25),
        total: i.total || (i.price || 0) * (i.qty || 1),
        barcode: i.barcode,
        size: i.variantSize || i.size,
      }))
    : [
        { name: 'Garment Article', qty: 1, price: displayAmount, mrp: Math.round(displayAmount * 1.25), total: displayAmount },
      ]

  const itemsSum = lineItems.reduce(
    (s: number, it: any) => s + Number(it.total ?? (it.price || 0) * (it.qty || 1)),
    0
  )
  const subtotalDisplay = itemsSum > 0 ? itemsSum : Number(transaction.subtotal || displayAmount || 0)
  const extraDiscount = Math.max(0, Number(itemDiscount) + Number(billDiscount))
  const effectiveDiscount = Number(extraDiscount + couponDiscount)
  const totalSavings = Number(transaction.totalSavings || effectiveDiscount || 0)

  const fmtAmt = (n: number) =>
    Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const gstAmt = Number(
    transaction.taxTotal !== undefined && transaction.taxTotal !== null
      ? transaction.taxTotal
      : Math.max(0, displayAmount - displayAmount / 1.05)
  )
  const taxableAmt = Math.max(0, displayAmount - gstAmt)
  const rawCustomer = transaction.customerName || 'Walk-in'
  const customerDisplay = rawCustomer === 'Walk-in Customer' ? 'Walk-in' : rawCustomer

  const buildHtml = () => {
    return generateReceiptHtml({
      storeName: storeTitle,
      storeAddress: storeAddress,
      storePhone: storePhone,
      gstin: storeGstin,
      invoiceNo: invoiceNum,
      date: paidTimestamp,
      paidAt: paidTimestamp,
      cashier: `${transaction.cashierName || 'Admin'}`,
      customer: {
        name: transaction.customerName || 'Walk-in Customer',
        phone: transaction.customerPhone || 'N/A',
        visitCount: visitCount,
        loyaltyPoints: loyaltyPoints,
      },
      items: lineItems,
      subtotal: transaction.subtotal || (transaction.amount ? transaction.amount * 0.95 : 0),
      itemDiscount: itemDiscount,
      discount: effectiveDiscount,
      totalSavings: totalSavings,
      tax: transaction.taxTotal !== undefined && transaction.taxTotal !== null ? transaction.taxTotal : gstAmt,
      total: displayAmount,
      paymentMethod: transaction.paymentMethod || 'UPI',
      splitDetails: transaction.splitDetails,
      isPaid: isPaid,
      claimedGift: claimedGift,
      couponInfo:
        transaction.couponCode && transaction.couponDiscount
          ? {
              couponName: transaction.couponName || 'ALAN Coupon',
              couponCode: transaction.couponCode,
              influencerName: transaction.influencerName,
              discountPercent: transaction.discountPercent || 0,
              discountAmount: transaction.couponDiscount,
            }
          : undefined,
      notes: transaction.notes,
      returnStatus: transaction.returnStatus,
      footerMessage: footerNotice,
      widthMm: widthMm,
    })
  }

  const handlePrint = async () => {
    setIsPrinting(true)
    const receiptHtml = buildHtml()

    if (isElectron) {
      try {
        const res = await (window as any).electronAPI.printReceipt({
          receiptHtml,
          printerName: settings?.receiptPrinterName || undefined,
          widthMm,
        })
        if (res?.success) {
          setPrintSuccess(true)
          toast.success(`Receipt ${invoiceNum} sent to printer!`)
          setTimeout(() => setPrintSuccess(false), 2500)
        } else {
          toast.error(res?.error || 'Thermal printer communication error.')
        }
      } catch (err) {
        console.error('Electron print error:', err)
        toast.error('Failed to print receipt.')
      }
    } else {
      const printWin = window.open('', '_blank', 'width=450,height=650')
      if (printWin) {
        printWin.document.write(receiptHtml)
        printWin.document.close()
        printWin.focus()
        printWin.print()
        printWin.close()
      }
      setPrintSuccess(true)
      setTimeout(() => setPrintSuccess(false), 2500)
    }
    setIsPrinting(false)
  }

  const handleDownloadPdf = () => {
    setIsDownloadingPdf(true)
    const receiptHtml = buildHtml()
    const printWin = window.open('', '_blank', 'width=520,height=750')
    if (printWin) {
      printWin.document.write(receiptHtml)
      printWin.document.close()
      printWin.focus()
      setTimeout(() => {
        printWin.print()
        setIsDownloadingPdf(false)
        toast.success(`Generated printable PDF for ${invoiceNum}`)
      }, 350)
    } else {
      setIsDownloadingPdf(false)
      toast.error('Pop-up blocked. Please allow pop-ups to print or download PDF.')
    }
  }

  const handleWhatsAppSend = () => {
    const saleObject = {
      ...transaction,
      subtotal: transaction.subtotal || transaction.amount || 0,
      grandTotal: transaction.grandTotal || transaction.amount || 0,
      taxTotal: transaction.taxTotal || (transaction.amount ? transaction.amount * 0.05 : 0),
      billDiscount: transaction.billDiscount || 0,
      items: transaction.items || [
        { productName: 'Basic T-Shirt', qty: 1, total: transaction.amount || 1999 },
      ],
      customerPhone: customPhone || transaction.customerPhone,
      claimedGift: claimedGift,
    }

    openWhatsAppReceipt(saleObject, customPhone || transaction.customerPhone)
    setWhatsAppSuccess(true)
    setTimeout(() => setWhatsAppSuccess(false), 3000)
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#CBD5E1] w-full max-w-lg overflow-hidden flex flex-col max-h-[94vh]">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#0D1117] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-[#C9A45A]" />
            <h3 className="text-sm font-bold tracking-tight">Invoice Receipt & Official Bill</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Paper format selector (58mm vs 80mm) + TAP TO COPY INVOICE */}
        <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-semibold">Bill:</span>
            <CopyableInvoice invoiceNo={invoiceNum} />
          </div>

          <div className="flex items-center gap-1 bg-[#E2E8F0] p-0.5 rounded-lg">
            <button
              onClick={() => setWidthMm(58)}
              className={`px-3 py-1 rounded text-xs font-semibold transition ${
                widthMm === 58
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              58 mm
            </button>
            <button
              onClick={() => setWidthMm(80)}
              className={`px-3 py-1 rounded text-xs font-semibold transition ${
                widthMm === 80
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              80 mm
            </button>
          </div>
        </div>

        {/* Simulated Thermal Paper Bill matching ALAN 58mm / 80mm layout */}
        <div className="p-4 sm:p-5 overflow-y-auto bg-[#E2E8F0]/75 flex items-start justify-center max-h-[450px]">
          <div
            className={`bg-white p-4 sm:p-5 shadow-lg border border-slate-300 rounded-sm text-[#111111] transition-all ${
              widthMm === 58 ? 'w-[244px] text-[10.5px]' : 'w-[340px] text-[12px]'
            }`}
          >
            {/* 1. Centered Logo + SALES RECEIPT */}
            <div className="text-center pb-1.5">
              <div className="flex justify-center mb-1">
                <img
                  src={alanLogoImg}
                  alt="ALAN"
                  className={`${widthMm === 58 ? 'h-12' : 'h-14'} w-auto object-contain`}
                />
              </div>
              <div className={`font-extrabold uppercase tracking-wider text-[#111111] ${widthMm === 58 ? 'text-[12px]' : 'text-[14px]'}`}>
                SALES RECEIPT
              </div>
            </div>

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 2. Metadata */}
            <div className={`space-y-0.5 leading-snug ${widthMm === 58 ? 'text-[10px]' : 'text-[11.5px]'}`}>
              <div>Invoice: {invoiceNum}</div>
              <div>{paidTimestamp}</div>
              <div>
                Customer: {customerDisplay}
                {transaction.customerPhone && transaction.customerPhone !== 'N/A'
                  ? ` (${transaction.customerPhone})`
                  : ''}
              </div>
            </div>

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 3. Items (58mm stacked vs 80mm 3-column table) */}
            {widthMm === 58 ? (
              <div className="space-y-1.5 text-[10.5px]">
                {lineItems.map((it: any, i: number) => (
                  <div key={i}>
                    <div className="font-bold text-[#111111]">
                      {it.name}
                      {it.size ? ` (${it.size})` : ''}
                    </div>
                    <div className="flex justify-between tabular-nums text-[#222222]">
                      <span>
                        {it.qty} x {fmtAmt(it.price)}
                      </span>
                      <span>{fmtAmt(it.total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[11.5px]">
                <thead>
                  <tr className="border-b border-dashed border-[#222222] font-bold">
                    <th className="pb-1">Item</th>
                    <th className="pb-1 text-center w-10">Qty</th>
                    <th className="pb-1 text-right w-20">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((it: any, i: number) => (
                    <tr key={i}>
                      <td className="py-1 pr-1 font-bold text-[#111111]">
                        {it.name}
                        {it.size ? <span className="font-normal text-[10px] text-slate-600"> ({it.size})</span> : ''}
                      </td>
                      <td className="py-1 text-center tabular-nums">{it.qty}</td>
                      <td className="py-1 text-right tabular-nums">{fmtAmt(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 4. Totals & Taxes */}
            <div className={`space-y-1 tabular-nums ${widthMm === 58 ? 'text-[10px]' : 'text-[11.5px]'}`}>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{fmtAmt(subtotalDisplay)}</span>
              </div>
              {transaction.couponCode && couponDiscount > 0 && (
                <div className="flex justify-between">
                  <span>
                    Coupon {transaction.couponCode}
                    {transaction.discountPercent ? ` (${transaction.discountPercent}%)` : ''}
                  </span>
                  <span>-{fmtAmt(couponDiscount)}</span>
                </div>
              )}
              {extraDiscount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{fmtAmt(extraDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Taxable</span>
                <span>{fmtAmt(taxableAmt)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST 5%</span>
                <span>{fmtAmt(gstAmt)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 5. Bold Centered TOTAL */}
            <div className={`text-center font-black tracking-tight tabular-nums py-0.5 ${widthMm === 58 ? 'text-[17px]' : 'text-[21px]'}`}>
              TOTAL ₹{fmtAmt(displayAmount)}
            </div>

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 6. Payment & Savings */}
            <div className={`space-y-0.5 leading-snug tabular-nums ${widthMm === 58 ? 'text-[10px]' : 'text-[11.5px]'}`}>
              <div>Payment: {transaction.paymentMethod || 'UPI'}</div>
              <div>Paid ₹{fmtAmt(displayAmount)}</div>
              {totalSavings > 0 && <div>You saved ₹{fmtAmt(totalSavings)}</div>}
              {claimedGift && <div>Gift Claimed: {claimedGift} (FREE)</div>}
            </div>

            <div className="border-t border-dashed border-[#222222] my-2" />

            {/* 7. Footer & Bold Scannable Barcode */}
            <div className={`text-center leading-snug mb-2 ${widthMm === 58 ? 'text-[9.5px]' : 'text-[11px]'}`}>
              <div>Thank you for shopping with us!</div>
              <div>{settings?.receiptFooter || 'Keep this receipt for exchanges.'}</div>
            </div>

            <div className="flex flex-col items-center">
              <div
                className={`w-full flex justify-center [&>svg]:w-full [&>svg]:h-auto ${widthMm === 58 ? 'max-w-[190px]' : 'max-w-[260px]'}`}
                dangerouslySetInnerHTML={{
                  __html: generateBarcodeSvg(invoiceNum, widthMm === 58 ? 200 : 265, widthMm === 58 ? 42 : 48, {
                    showText: false,
                    quietZoneModules: 4,
                  }),
                }}
              />
              <div className={`font-semibold tracking-wider mt-1 ${widthMm === 58 ? 'text-[12px]' : 'text-[14px]'}`}>
                {invoiceNum}
              </div>
            </div>
          </div>
        </div>

        {/* WhatsApp Quick Dispatch Bar */}
        <div className="px-5 py-3 bg-[#F0FDF4] border-t border-emerald-200 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 flex-1">
            <div className="w-7 h-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <input
                type="tel"
                value={customPhone || transaction.customerPhone || ''}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="WhatsApp Phone (e.g. 9840123456)..."
                className="w-full px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg text-xs font-mono font-bold text-emerald-950 outline-none"
              />
            </div>
          </div>

          <button
            onClick={handleWhatsAppSend}
            className="px-4 py-1.5 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
          >
            {whatsAppSuccess ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Opened!</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>Send WhatsApp</span>
              </>
            )}
          </button>
        </div>

        {/* Modal Footer Controls with PDF Download + Thermal Print */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            {/* Download PDF Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5 text-[#C9A45A]" />
              <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
            </button>

            {/* Print Thermal Receipt Button */}
            <button
              onClick={handlePrint}
              disabled={isPrinting}
              className="flex items-center gap-2 px-4 py-2 bg-[#111827] hover:bg-[#1F2937] text-white rounded-lg text-xs font-bold transition shadow-md cursor-pointer disabled:opacity-60"
            >
              {printSuccess ? (
                <>
                  <Check className="h-4 w-4 text-[#C9A45A]" />
                  <span>Printed Successfully!</span>
                </>
              ) : (
                <>
                  <Printer className="h-4 w-4" />
                  <span>{isPrinting ? 'Printing...' : 'Print Thermal Receipt'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
