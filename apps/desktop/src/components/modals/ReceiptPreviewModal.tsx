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
  const couponDiscount = transaction.couponDiscount || 0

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

  const totalPcs = lineItems.reduce((s: number, it: any) => s + (it.qty || 1), 0)
  const totalMrp = lineItems.reduce((s: number, it: any) => s + ((it.mrp || Math.round(it.price * 1.25)) * (it.qty || 1)), 0)
  const effectiveDiscount = (itemDiscount + billDiscount + couponDiscount) > 0
    ? Math.round(itemDiscount + billDiscount + couponDiscount)
    : Math.max(0, totalMrp - displayAmount)
  const totalSavings = transaction.totalSavings || effectiveDiscount

  const taxableValue = (displayAmount / 1.05).toFixed(2)
  const totalGst = (displayAmount - displayAmount / 1.05).toFixed(2)
  const halfGst = (Number(totalGst) / 2).toFixed(2)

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
      tax: transaction.taxTotal || Number(totalGst),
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150">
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

        {/* Simulated Structured Thermal Paper Bill with Alan Brand Logo */}
        <div className="p-4 sm:p-5 overflow-y-auto bg-[#E2E8F0]/75 flex items-start justify-center max-h-[430px]">
          <div
            className={`bg-white p-4 sm:p-5 shadow-lg border border-slate-300 rounded-md text-slate-950 transition-all ${
              widthMm === 58 ? 'w-[258px] text-[10px]' : 'w-[350px] text-[11.5px]'
            }`}
          >
            {/* 1. Centered Alan Logo & Brand Identity */}
            <div className="text-center pb-2.5">
              <div className="flex justify-center mb-1.5">
                <img
                  src={alanLogoImg}
                  alt="Alan Brand Logo"
                  className={`${widthMm === 58 ? 'h-12' : 'h-16'} w-auto object-contain`}
                />
              </div>
              <div className="font-black text-[15px] tracking-wider text-black uppercase leading-tight">
                {storeTitle}
              </div>
              <div className="text-[9px] font-extrabold tracking-[0.16em] text-slate-600 uppercase mt-0.5">
                PREMIUM MENSWEAR STYLE
              </div>
              <div className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                {storeAddress}
              </div>
              <div className="text-[10px] text-slate-600">
                Ph: {storePhone}
              </div>
              <div className="inline-block mt-1.5 px-2 py-0.5 border border-slate-900 rounded text-[9px] font-mono font-extrabold text-slate-900 tracking-wide">
                GSTIN : {storeGstin}
              </div>
            </div>

            {/* Structured Banner Divider */}
            <div className="flex items-center gap-2 my-2">
              <div className="flex-1 border-t-2 border-slate-900" />
              <span className="px-2 py-0.5 border-2 border-slate-900 rounded text-[9px] font-black uppercase tracking-widest text-slate-900">
                Cash Bill · Tax Invoice
              </span>
              <div className="flex-1 border-t-2 border-slate-900" />
            </div>

            {/* Rubber Stamp PAID */}
            <div className="flex justify-center my-2">
              <span className="inline-block px-3 py-0.5 text-[10px] font-black tracking-widest text-emerald-800 border-2 border-emerald-600 rounded bg-emerald-50 shadow-2xs">
                ✔ PAID [{transaction.paymentMethod || 'UPI'}]
              </span>
            </div>

            {/* 2. Framed Bill Metadata Box */}
            <div className="border border-slate-800 rounded-md p-2 mb-2.5 text-[10.5px] bg-slate-50/40 space-y-1">
              <div className="flex justify-between items-baseline">
                <span>
                  <span className="font-extrabold">BILL NO:</span>{' '}
                  <span className="font-mono font-black">{invoiceNum}</span>
                </span>
                <span className="font-mono text-[9.5px] text-slate-600">{paidTimestamp}</span>
              </div>
              <div className="border-t border-dashed border-slate-300 pt-1 flex justify-between items-baseline">
                <span>
                  <span className="font-extrabold">CUSTOMER:</span>{' '}
                  <span className="font-bold">{transaction.customerName || 'Walk-in Customer'}</span>
                </span>
                {transaction.customerPhone && transaction.customerPhone !== 'N/A' && (
                  <span className="font-mono text-[9.5px]">{transaction.customerPhone}</span>
                )}
              </div>
              <div className="border-t border-dashed border-slate-300 pt-1 flex justify-between items-baseline text-[10px]">
                <span>
                  <span className="font-extrabold">CASHIER:</span> {transaction.cashierName || 'Admin'}
                </span>
                <span className="font-bold">ITEMS: {totalPcs} Pcs</span>
              </div>
              {transaction.customerName && transaction.customerName !== 'Walk-in Customer' && (
                <div className="border-t border-dashed border-slate-300 pt-1 flex justify-between text-[9.5px] text-emerald-800 font-bold">
                  <span>Loyalty Profile:</span>
                  <span>Visit #{visitCount} • {loyaltyPoints} Pts</span>
                </div>
              )}
            </div>

            {/* 3. Itemized Structured Garment Table */}
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y-2 border-slate-900 bg-slate-100 text-[9.5px] font-black uppercase text-slate-900">
                  <th className="py-1.5 pr-1">Name</th>
                  <th className="py-1.5 px-1 text-center">Pcs</th>
                  <th className="py-1.5 px-1 text-right">MRP</th>
                  <th className="py-1.5 px-1 text-right">Rate</th>
                  <th className="py-1.5 pl-1 text-right">Amt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dotted divide-slate-300 text-[10.5px]">
                {lineItems.map((it: any, i: number) => (
                  <tr key={i}>
                    <td className="py-1.5 pr-1 font-bold text-slate-900">
                      <div>{String(it.name).toUpperCase()}</div>
                      {(it.size || it.barcode) && (
                        <div className="text-[8.5px] text-slate-500 font-mono font-semibold">
                          {it.size ? `Size: ${it.size}` : ''} {it.barcode ? `[${it.barcode}]` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-1.5 px-1 text-center align-top font-bold">{it.qty}</td>
                    <td className="py-1.5 px-1 text-right align-top font-mono text-slate-500">
                      {it.mrp}
                    </td>
                    <td className="py-1.5 px-1 text-right align-top font-mono">
                      {Math.round(it.price)}
                    </td>
                    <td className="py-1.5 pl-1 text-right align-top font-mono font-extrabold text-slate-950">
                      {Number(it.total).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* 4. Totals & Discount */}
            <div className="border-t-2 border-slate-900 pt-1.5 mt-0.5 space-y-1 text-[10.5px]">
              <div className="flex justify-between font-bold">
                <span>TOTAL ({totalPcs} Pcs)</span>
                <span className="font-mono">MRP ₹{Math.round(totalMrp)}</span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-extrabold">
                  <span>DISCOUNT / SAVED</span>
                  <span className="font-mono">- ₹{effectiveDiscount}</span>
                </div>
              )}
            </div>

            {/* 5. Hero Grand Total Box */}
            <div className="mt-2 border-2 border-slate-900 rounded-md p-2.5 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 bg-slate-900 text-white rounded text-[9px] font-black uppercase tracking-wider">
                    {transaction.paymentMethod || 'Cash'} Paid
                  </span>
                  <div className="text-[10px] font-mono font-bold text-slate-800 mt-1">
                    Amt: ₹{Math.round(displayAmount)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[8.5px] font-black uppercase tracking-wider text-slate-500">
                    Net Payable
                  </div>
                  <div className="text-xl font-black font-mono text-slate-950 leading-none">
                    Rs.{Math.round(displayAmount)}
                  </div>
                </div>
              </div>
              <div className="mt-1.5 pt-1 border-t border-slate-200 flex justify-between text-[9px] font-bold text-slate-600">
                <span>Inclusive of All Taxes.</span>
                {totalSavings > 0 && (
                  <span className="text-emerald-700">Saved ₹{Math.round(totalSavings)}</span>
                )}
              </div>
            </div>

            {transaction.couponCode && transaction.couponDiscount ? (
              <div className="mt-2 p-2 bg-[#FAF6EE] border border-[#C89B62] rounded text-[10px] text-[#161210] space-y-0.5">
                <div className="font-black uppercase tracking-wide border-b border-[#E5D3B3] pb-0.5">
                  Coupon Applied
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Coupon Code:</span>
                  <span className="font-mono font-bold">{transaction.couponCode}</span>
                </div>
                {transaction.influencerName && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Influencer:</span>
                    <span className="font-semibold">{transaction.influencerName}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-[#5C411C]">
                  <span>Discount Saved:</span>
                  <span className="font-mono">- ₹{Math.round(transaction.couponDiscount)}</span>
                </div>
              </div>
            ) : null}

            {claimedGift && (
              <div className="mt-2 p-2 bg-gradient-to-r from-amber-50 to-[#FEF3C7] border border-amber-300 rounded text-[10px] text-amber-950 font-bold space-y-0.5">
                <div className="flex items-center gap-1">
                  <Gift className="h-3 w-3 text-amber-600 shrink-0" />
                  <span>GIFT CLAIMED: {claimedGift}</span>
                </div>
                <div className="flex justify-between text-[9px] text-emerald-800 font-extrabold">
                  <span>Price Minus: 100% OFF</span>
                  <span>₹0.00 Net (FREE)</span>
                </div>
              </div>
            )}

            {/* 6. GST Summary Box */}
            <div className="mt-2 border border-dashed border-slate-500 rounded px-2 py-1.5 text-[9.5px] bg-white">
              <div className="flex justify-between font-bold text-slate-800">
                <span>5% Taxable Value:</span>
                <span className="font-mono">Rs.{taxableValue}</span>
              </div>
              <div className="flex justify-between text-slate-600 font-mono text-[9px]">
                <span>CGST 2.50%: Rs.{halfGst}</span>
                <span>SGST 2.50%: Rs.{halfGst}</span>
              </div>
            </div>

            {/* 7. Bold Scannable Invoice Barcode */}
            <div className="mt-3 pt-2 border-t border-dashed border-slate-400 flex flex-col items-center">
              <div
                className="w-full max-w-[220px] flex justify-center [&>svg]:w-full [&>svg]:h-auto"
                dangerouslySetInnerHTML={{
                  __html: generateBarcodeSvg(invoiceNum, 220, 38, {
                    showText: true,
                    fontSize: 11,
                    quietZoneModules: 6,
                    letterSpacing: 1.5,
                  }),
                }}
              />
            </div>

            {/* 8. Footer */}
            <div className="text-center text-[10px] font-extrabold text-slate-800 mt-2">
              நன்றி மீண்டும் வருக! Thank you for shopping with us.
            </div>
            <div className="text-center text-[8.5px] font-semibold text-slate-500 mt-1 pt-1 border-t border-slate-200">
              {footerNotice}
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
