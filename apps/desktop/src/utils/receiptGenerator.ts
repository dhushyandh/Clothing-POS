import { ALAN_LOGO_DATA_URL } from './billLogo.ts'
import { generateBarcodeSvg } from './barcodeUtils.ts'

export interface ReceiptItem {
  name: string
  qty: number
  price: number // Rate / Selling price
  mrp?: number  // MRP if available, defaults to price * 1.25 or price
  total: number
  barcode?: string
  size?: string
}

export interface ReceiptData {
  storeName: string
  storeSubtitle?: string
  storeAddress: string
  storePhone: string
  gstin: string
  invoiceNo: string
  date: string
  time?: string
  cashier: string
  logoUrl?: string
  customer?: {
    name: string
    phone?: string
    visitCount?: number
    loyaltyPoints?: number
  }
  items: ReceiptItem[]
  subtotal: number
  itemDiscount?: number
  billDiscountPercent?: number
  discount: number
  tax: number
  total: number
  paymentMethod: string
  splitDetails?: { cash: number; upi: number; card: number }
  isPaid?: boolean
  paidAt?: string
  claimedGift?: string
  couponInfo?: {
    couponName: string
    couponCode: string
    influencerName?: string
    discountPercent: number
    discountAmount: number
  }
  notes?: string
  totalSavings?: number
  returnStatus?: string
  footerMessage?: string
  widthMm?: 58 | 80
}

export function generateReceiptHtml(data: ReceiptData): string {
  const is58 = data.widthMm === 58
  const widthMm = is58 ? 58 : 80

  const logoSrc = data.logoUrl || ALAN_LOGO_DATA_URL
  const storeTitle = data.storeName || 'ALAN'
  const invoiceNo = data.invoiceNo || 'AL-004329'

  const fmtAmt = (n: number) =>
    Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  // Clean formatted date & time (e.g. "20 Dec 2026 04:30 PM")
  let dateStr = data.date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  let timeStr = data.time || ''
  if (!timeStr && dateStr.includes(',')) {
    const parts = dateStr.split(',')
    dateStr = parts[0].trim()
    timeStr = parts.slice(1).join(',').trim()
  }
  if (!timeStr) {
    timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
  }

  const rawCust = data.customer?.name || 'Walk-in'
  const customerDisplay = rawCust === 'Walk-in Customer' ? 'Walk-in' : rawCust
  const customerPhone = data.customer?.phone && data.customer.phone !== 'N/A' ? data.customer.phone : ''

  const itemsSum = data.items.reduce(
    (sum, item) => sum + Number(item.total ?? (item.price || 0) * (item.qty || 1)),
    0
  )
  const subtotalAmt = itemsSum > 0 ? itemsSum : Number(data.subtotal || data.total || 0)

  const couponAmt = Number(data.couponInfo?.discountAmount || 0)
  const totalDiscountRaw = Number(data.discount || 0)
  const extraDiscountAmt = Math.max(0, totalDiscountRaw - couponAmt)
  const totalSavedAmt = Number(data.totalSavings || totalDiscountRaw || couponAmt || 0)

  const netTotal = Number(data.total || 0)
  const gstAmt = Number(
    data.tax !== undefined && data.tax !== null
      ? data.tax
      : Math.max(0, netTotal - netTotal / 1.05)
  )
  const taxableAmt = Math.max(0, netTotal - gstAmt)

  // Full-width bold invoice barcode SVG (text rendered crisp underneath for exact mockup match)
  const invoiceBarcodeSvg = generateBarcodeSvg(invoiceNo, is58 ? 200 : 265, is58 ? 42 : 48, {
    showText: false,
    quietZoneModules: 4,
  })

  // Adaptive item rendering matching the 58mm vs 80mm mockup
  const itemsSectionHtml = is58
    ? `
      <div class="items-58">
        ${data.items
          .map((item) => {
            const qty = item.qty || 1
            const rate = Number(item.price || 0)
            const amt = Number(item.total ?? rate * qty)
            return `
              <div class="item-58-block">
                <div class="item-58-name">${item.name}${item.size ? ` (${item.size})` : ''}</div>
                <div class="item-58-sub">
                  <span>${qty} x ${fmtAmt(rate)}</span>
                  <span class="num">${fmtAmt(amt)}</span>
                </div>
              </div>
            `
          })
          .join('')}
      </div>
    `
    : `
      <table class="items-table">
        <thead>
          <tr>
            <th style="text-align: left;">Item</th>
            <th style="text-align: center; width: 42px;">Qty</th>
            <th style="text-align: right; width: 82px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${data.items
            .map((item) => {
              const qty = item.qty || 1
              const amt = Number(item.total ?? (item.price || 0) * qty)
              return `
                <tr>
                  <td style="text-align: left; font-weight: 700;">
                    ${item.name}${item.size ? ` <span class="size-tag">(${item.size})</span>` : ''}
                  </td>
                  <td style="text-align: center;" class="num">${qty}</td>
                  <td style="text-align: right;" class="num">${fmtAmt(amt)}</td>
                </tr>
              `
            })
            .join('')}
        </tbody>
      </table>
    `

  const couponBlockHtml = data.couponInfo
    ? `
      <div class="summary-row">
        <span>Coupon ${data.couponInfo.couponCode} (${data.couponInfo.discountPercent}%)</span>
        <span class="num">-${fmtAmt(data.couponInfo.discountAmount)}</span>
      </div>
      ${
        data.couponInfo.influencerName
          ? `<div class="coupon-meta">COUPON APPLIED · ${data.couponInfo.influencerName}</div>`
          : `<div class="coupon-meta">COUPON APPLIED</div>`
      }
    `
    : ''

  const paymentSummaryLines = (() => {
    const method = data.paymentMethod || 'Cash'
    if (method === 'Split' && data.splitDetails) {
      const parts: string[] = []
      if (data.splitDetails.cash > 0) parts.push(`Cash ₹${fmtAmt(data.splitDetails.cash)}`)
      if (data.splitDetails.upi > 0) parts.push(`UPI ₹${fmtAmt(data.splitDetails.upi)}`)
      if (data.splitDetails.card > 0) parts.push(`Card ₹${fmtAmt(data.splitDetails.card)}`)
      return parts.length ? `Split (${parts.join(' + ')})` : 'Split'
    }
    return method
  })()

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Receipt - ${invoiceNo}</title>
        <style>
          @page {
            size: ${widthMm}mm auto;
            margin: 0;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            background: #ffffff;
            color: #111111;
            width: ${widthMm}mm;
            padding: ${is58 ? '4mm 3.5mm' : '6mm 5mm'};
            font-size: ${is58 ? '10.5px' : '12px'};
            line-height: 1.4;
            -webkit-print-color-adjust: exact;
          }
          .num {
            font-variant-numeric: tabular-nums;
          }
          .center {
            text-align: center;
          }
          .header {
            text-align: center;
            padding-bottom: ${is58 ? '5px' : '7px'};
          }
          .bill-logo {
            height: ${is58 ? '14mm' : '17mm'};
            width: auto;
            max-width: 100%;
            object-fit: contain;
            display: block;
            margin: 0 auto 2px auto;
          }
          .receipt-title {
            font-size: ${is58 ? '12px' : '14px'};
            font-weight: 800;
            letter-spacing: 0.8px;
            text-transform: uppercase;
            margin-top: 2px;
          }
          .dashed-rule {
            border-top: 1px dashed #222222;
            margin: ${is58 ? '6px 0' : '8px 0'};
          }
          .meta-block {
            font-size: ${is58 ? '10px' : '11.5px'};
            line-height: 1.45;
          }
          .items-58 {
            display: flex;
            flex-direction: column;
            gap: 5px;
          }
          .item-58-name {
            font-weight: 700;
            color: #111111;
          }
          .item-58-sub {
            display: flex;
            justify-content: space-between;
            color: #222222;
          }
          table.items-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11.5px;
          }
          table.items-table thead th {
            font-weight: 700;
            padding-bottom: 4px;
            border-bottom: 1px dashed #222222;
          }
          table.items-table tbody td {
            padding: 3.5px 0;
            vertical-align: top;
          }
          .size-tag {
            font-weight: 500;
            font-size: 10px;
            color: #444;
          }
          .summary-block {
            display: flex;
            flex-direction: column;
            gap: 2.5px;
            font-size: ${is58 ? '10px' : '11.5px'};
          }
          .summary-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            gap: 8px;
          }
          .coupon-meta {
            font-size: ${is58 ? '8.5px' : '9.5px'};
            color: #444444;
            font-weight: 600;
            letter-spacing: 0.3px;
          }
          .hero-total {
            text-align: center;
            font-size: ${is58 ? '17px' : '21px'};
            font-weight: 900;
            letter-spacing: -0.2px;
            padding: ${is58 ? '3px 0' : '4px 0'};
          }
          .payment-block {
            font-size: ${is58 ? '10px' : '11.5px'};
            line-height: 1.45;
          }
          .footer-msg {
            text-align: center;
            font-size: ${is58 ? '9.5px' : '11px'};
            line-height: 1.4;
            margin-bottom: ${is58 ? '6px' : '8px'};
          }
          .barcode-wrap {
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-top: 4px;
          }
          .barcode-wrap svg {
            width: 100%;
            max-width: ${is58 ? '48mm' : '64mm'};
            height: auto;
            display: block;
          }
          .barcode-text {
            font-size: ${is58 ? '12px' : '14px'};
            font-weight: 600;
            letter-spacing: 0.8px;
            margin-top: 3px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <img src="${logoSrc}" alt="${storeTitle}" class="bill-logo" />
          <div class="receipt-title">SALES RECEIPT</div>
        </div>

        <div class="dashed-rule"></div>

        <div class="meta-block">
          <div>Invoice: ${invoiceNo}</div>
          <div>${dateStr}${timeStr ? `  ${timeStr}` : ''}</div>
          <div>Customer: ${customerDisplay}${customerPhone ? ` (${customerPhone})` : ''}</div>
        </div>

        <div class="dashed-rule"></div>

        ${itemsSectionHtml}

        <div class="dashed-rule"></div>

        <div class="summary-block">
          <div class="summary-row">
            <span>Subtotal</span>
            <span class="num">${fmtAmt(subtotalAmt)}</span>
          </div>
          ${couponBlockHtml}
          ${
            extraDiscountAmt > 0
              ? `
                <div class="summary-row">
                  <span>Discount${data.billDiscountPercent ? ` (${data.billDiscountPercent}%)` : ''}</span>
                  <span class="num">-${fmtAmt(extraDiscountAmt)}</span>
                </div>
              `
              : ''
          }
          <div class="summary-row">
            <span>Taxable</span>
            <span class="num">${fmtAmt(taxableAmt)}</span>
          </div>
          <div class="summary-row">
            <span>GST 5%</span>
            <span class="num">${fmtAmt(gstAmt)}</span>
          </div>
        </div>

        <div class="dashed-rule"></div>

        <div class="hero-total num">TOTAL ₹${fmtAmt(netTotal)}</div>

        <div class="dashed-rule"></div>

        <div class="payment-block">
          <div>Payment: ${paymentSummaryLines}</div>
          <div class="num">Paid ₹${fmtAmt(netTotal)}</div>
          ${totalSavedAmt > 0 ? `<div class="num">You saved ₹${fmtAmt(totalSavedAmt)}</div>` : ''}
          ${
            data.claimedGift
              ? `<div>Gift Claimed: ${data.claimedGift} (FREE)</div>`
              : ''
          }
        </div>

        <div class="dashed-rule"></div>

        <div class="footer-msg">
          <div>Thank you for shopping with us!</div>
          <div>${data.footerMessage || 'Keep this receipt for exchanges.'}</div>
        </div>

        <div class="barcode-wrap">
          ${invoiceBarcodeSvg}
          <div class="barcode-text">${invoiceNo}</div>
        </div>
      </body>
    </html>
  `
}

export function generateReturnSlipHtml(record: any): string {
  const items = record.returnedItems || []
  const itemsHtml = items.map((it: any) => `
    <tr>
      <td style="padding: 2px 0;">
        <div class="bold">${it.productName || 'Garment'}</div>
        <div style="font-size: 10px; color: #444;">${it.variantSize ? `Size: ${it.variantSize}` : ''} ${it.color ? `· ${it.color}` : ''} [${it.sku || ''}]</div>
      </td>
      <td class="center" style="vertical-align: top;">${it.qty}</td>
      <td class="right" style="vertical-align: top;">₹${Math.round(it.refundRate || 0)}</td>
      <td class="bold right" style="vertical-align: top;">₹${Math.round(it.totalRefund || (it.qty * it.refundRate) || 0)}</td>
    </tr>
  `).join('')

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Return Voucher - ${record.returnNo}</title>
        <style>
          @page { size: 80mm auto; margin: 0; }
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 12px;
            color: #000;
            margin: 0;
            padding: 8px 12px;
            width: 72mm;
            line-height: 1.35;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .bold { font-weight: 700; }
          .voucher-title { font-size: 14px; font-weight: 900; letter-spacing: 0.5px; margin-top: 4px; }
          .store-name { font-size: 15px; font-weight: 900; letter-spacing: 1px; }
          .dashed { border-top: 1px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { border-bottom: 1px dashed #000; padding: 3px 0; text-align: left; }
        </style>
      </head>
      <body>
        <div class="center" style="margin-bottom: 4px;">
          <img src="${ALAN_LOGO_DATA_URL}" alt="Alan Logo" style="height: 18mm; width: auto; display: inline-block;" />
        </div>
        <div class="center store-name">ALAN</div>
        <div class="center" style="font-size: 10px;">RETAIL STORE</div>
        <div class="center voucher-title" style="border: 1.5px solid #000; padding: 2px 4px; border-radius: 3px;">RETURN & REFUND VOUCHER</div>
        <div class="dashed"></div>
        <div style="font-size: 11px;">
          <div><span class="bold">Return No:</span> ${record.returnNo}</div>
          <div><span class="bold">Orig. Invoice:</span> ${record.originalInvoiceNo}</div>
          <div><span class="bold">Date & Time:</span> ${record.date}</div>
          <div><span class="bold">Customer:</span> ${record.customerName || 'Walk-in'} ${record.customerPhone ? `(${record.customerPhone})` : ''}</div>
          <div><span class="bold">Cashier:</span> ${record.cashierName || 'Staff'}</div>
          <div><span class="bold">Reason:</span> ${record.reason || 'Customer Return'}</div>
        </div>
        <div class="dashed"></div>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th class="center">Qty</th>
              <th class="right">Rate</th>
              <th class="right">Refund</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        <div class="dashed"></div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: bold; margin: 4px 0;">
          <span>TOTAL REFUND:</span>
          <span>₹${Math.round(record.totalRefund || 0)}</span>
        </div>
        <div style="font-size: 11px; margin-bottom: 6px;">
          <span class="bold">Refund Mode:</span> ${record.action || 'Cash Refund'}
        </div>
        ${record.notes ? `<div style="font-size: 10px; color: #555;">Notes: ${record.notes}</div>` : ''}
        <div class="dashed"></div>
        <div style="margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px;">
          <span>Customer Sign: ________________</span>
          <span>Cashier: ________________</span>
        </div>
        <div class="center" style="margin-top: 12px; font-size: 10px;">
          *** ALAN • RETAIL POS ***
        </div>
      </body>
    </html>
  `
}

export function generateExchangeSlipHtml(record: any): string {
  const ret = record.returnedItem
  const rep = record.replacementItem

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Exchange Voucher - ${record.exchangeNo}</title>
        <style>
          @page { size: 80mm auto; margin: 0; }
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 12px;
            color: #000;
            margin: 0;
            padding: 8px 12px;
            width: 72mm;
            line-height: 1.35;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .bold { font-weight: 700; }
          .voucher-title { font-size: 14px; font-weight: 900; letter-spacing: 0.5px; margin-top: 4px; }
          .store-name { font-size: 15px; font-weight: 900; letter-spacing: 1px; }
          .dashed { border-top: 1px dashed #000; margin: 6px 0; }
          .box { border: 1px dashed #777; padding: 6px; border-radius: 4px; margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="center" style="margin-bottom: 4px;">
          <img src="${ALAN_LOGO_DATA_URL}" alt="Alan Logo" style="height: 18mm; width: auto; display: inline-block;" />
        </div>
        <div class="center store-name">ALAN</div>
        <div class="center" style="font-size: 10px;">RETAIL STORE</div>
        <div class="center voucher-title" style="border: 1.5px solid #000; padding: 2px 4px; border-radius: 3px;">GARMENT EXCHANGE VOUCHER</div>
        <div class="dashed"></div>
        <div style="font-size: 11px;">
          <div><span class="bold">Exchange No:</span> ${record.exchangeNo}</div>
          <div><span class="bold">Orig. Invoice:</span> ${record.originalInvoiceNo}</div>
          <div><span class="bold">Date & Time:</span> ${record.date}</div>
          <div><span class="bold">Customer:</span> ${record.customerName || 'Walk-in'} ${record.customerPhone ? `(${record.customerPhone})` : ''}</div>
          <div><span class="bold">Cashier:</span> ${record.cashierName || 'Staff'}</div>
          <div><span class="bold">Reason:</span> ${ret?.reason || 'Size/Style Exchange'}</div>
        </div>
        <div class="dashed"></div>
        <div class="box">
          <div class="bold" style="font-size: 11px; color: #b91c1c;">RETURNED GARMENT:</div>
          <div class="bold">${ret?.productName || 'Garment'}</div>
          <div style="font-size: 10px;">${ret?.variantSize ? `Size: ${ret.variantSize}` : ''} ${ret?.color ? `· ${ret.color}` : ''} [${ret?.sku || ''}]</div>
          <div style="display: flex; justify-content: space-between; font-size: 11px; margin-top: 3px;">
            <span>Qty: ${ret?.qty || 1} × ₹${ret?.unitPrice || 0}</span>
            <span class="bold">Amount: ₹${ret?.amount || 0}</span>
          </div>
        </div>
        <div class="box">
          <div class="bold" style="font-size: 11px; color: #15803d;">REPLACEMENT GARMENT:</div>
          <div class="bold">${rep?.productName || 'Garment'}</div>
          <div style="font-size: 10px;">${rep?.variantSize ? `Size: ${rep.variantSize}` : ''} ${rep?.color ? `· ${rep.color}` : ''} [${rep?.sku || ''}]</div>
          <div style="display: flex; justify-content: space-between; font-size: 11px; margin-top: 3px;">
            <span>Qty: ${rep?.qty || 1} × ₹${rep?.unitPrice || 0}</span>
            <span class="bold">Amount: ₹${rep?.amount || 0}</span>
          </div>
        </div>
        <div class="dashed"></div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: bold; margin: 4px 0;">
          <span>${record.priceDifference >= 0 ? 'DIFFERENCE COLLECTED:' : 'REFUND TO CUSTOMER:'}</span>
          <span>₹${Math.abs(record.priceDifference || 0)}</span>
        </div>
        <div style="font-size: 11px;">
          <span class="bold">Settlement Mode:</span> ${record.paymentMethod || 'Cash'}
        </div>
        <div class="dashed"></div>
        <div style="margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px;">
          <span>Customer Sign: ________________</span>
          <span>Cashier: ________________</span>
        </div>
        <div class="center" style="margin-top: 12px; font-size: 10px;">
          *** ALAN • RETAIL POS ***
        </div>
      </body>
    </html>
  `
}
