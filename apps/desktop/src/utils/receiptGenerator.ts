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
  rewardInfo?: {
    campaignName: string
    rewardCode: string
    discountLabel?: string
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
  const storeTitle = data.storeName || "ALAN MEN'S WEAR"
  const storeSubtitle = data.storeSubtitle || "PREMIUM MENSWEAR STYLE"
  const storeAddress = data.storeAddress || "Main Road, Commercial Center"
  const storePhone = data.storePhone || "+91 98400 98400"
  const gstin = data.gstin || "33AABCS1234F1Z5"
  const invoiceNo = data.invoiceNo || "INV-2026-001043"

  // Date and Time separation
  let dateStr = data.date
  let timeStr = data.time || ''
  if (!timeStr && data.date) {
    if (data.date.includes(',')) {
      const parts = data.date.split(',')
      dateStr = parts[0].trim()
      timeStr = parts[1]?.trim() || ''
    } else {
      timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }
  }
  if (!timeStr) {
    timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  const customerName = data.customer?.name || "Walk-in Customer"
  const customerPhone = data.customer?.phone && data.customer.phone !== 'N/A' ? data.customer.phone : ''

  // Calculate totals and pieces
  const totalPcs = data.items.reduce((sum, item) => sum + (item.qty || 1), 0)
  const totalMrp = data.items.reduce((sum, item) => {
    const itemMrp = item.mrp || Math.round(item.price * 1.25)
    return sum + (itemMrp * (item.qty || 1))
  }, 0)

  const effectiveDiscount = data.discount > 0
    ? Math.round(data.discount)
    : Math.max(0, totalMrp - data.total)

  // GST Breakdown (Standard 5% retail clothing GST)
  const netTotal = data.total
  const taxableValue = (netTotal / 1.05).toFixed(2)
  const totalGst = (netTotal - (netTotal / 1.05)).toFixed(2)
  const halfGst = (Number(totalGst) / 2).toFixed(2)

  // Bold scannable invoice barcode for instant duplicate/return lookup
  const invoiceBarcodeSvg = generateBarcodeSvg(invoiceNo, is58 ? 175 : 220, is58 ? 32 : 38, {
    showText: true,
    fontSize: is58 ? 9 : 11,
    quietZoneModules: 6,
    letterSpacing: 1.5,
  })

  // Items table rows
  const itemRowsHtml = data.items.map((item) => {
    const itemMrp = item.mrp || Math.round(item.price * 1.25)
    const cleanName = item.name.toUpperCase()

    return `
      <tr class="item-row">
        <td style="text-align: left; padding: 3px 2px 3px 0; font-weight: 700;">
          <div>${cleanName}</div>
          ${item.size ? `<div style="font-size: ${is58 ? '7px' : '8.5px'}; font-weight: 600; color: #333;">SIZE: ${item.size}</div>` : ''}
        </td>
        <td style="text-align: center; padding: 3px 1px; font-weight: 700; vertical-align: top;">${item.qty}</td>
        <td style="text-align: right; padding: 3px 2px; vertical-align: top;">${itemMrp}</td>
        <td style="text-align: right; padding: 3px 2px; vertical-align: top;">${Math.round(item.price)}</td>
        <td style="text-align: right; padding: 3px 0 3px 2px; font-weight: 800; vertical-align: top;">${Number(item.total).toFixed(2)}</td>
      </tr>
    `
  }).join('')

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Bill - ${invoiceNo}</title>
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
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
            background: #ffffff;
            color: #000000;
            width: ${widthMm}mm;
            padding: ${is58 ? '3.5mm 2.5mm' : '5mm 4mm'};
            font-size: ${is58 ? '9px' : '10.5px'};
            line-height: 1.3;
            -webkit-print-color-adjust: exact;
          }
          .center { text-align: center; }
          .right { text-align: right; }
          .left { text-align: left; }
          .bold { font-weight: 800; }
          .mono { font-family: 'Consolas', 'Courier New', monospace; }

          /* Structured Brand Logo Header */
          .brand-header {
            text-align: center;
            padding-bottom: 5px;
          }
          .logo-wrap {
            display: flex;
            justify-content: center;
            align-items: center;
            margin-bottom: 3px;
          }
          .bill-logo {
            height: ${is58 ? '16mm' : '21mm'};
            width: auto;
            max-width: 100%;
            object-fit: contain;
            display: block;
          }
          .store-name {
            font-size: ${is58 ? '13px' : '15.5px'};
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            line-height: 1.15;
            margin-top: 2px;
          }
          .store-subtitle {
            font-size: ${is58 ? '8px' : '9px'};
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 1.2px;
            color: #222;
            margin-top: 1px;
          }
          .store-info {
            font-size: ${is58 ? '8px' : '9.5px'};
            color: #111;
            margin-top: 1px;
          }
          .gst-badge {
            display: inline-block;
            margin-top: 3px;
            padding: 1px 6px;
            border: 1px solid #000;
            border-radius: 3px;
            font-size: ${is58 ? '8px' : '9px'};
            font-weight: 800;
            font-family: 'Consolas', monospace;
            letter-spacing: 0.4px;
          }

          /* Structured Title Divider */
          .doc-banner {
            display: flex;
            align-items: center;
            gap: 6px;
            margin: 6px 0 5px 0;
          }
          .doc-banner::before,
          .doc-banner::after {
            content: '';
            flex: 1;
            border-top: 1.5px solid #000;
          }
          .doc-banner span {
            font-size: ${is58 ? '8px' : '9px'};
            font-weight: 900;
            letter-spacing: 1.2px;
            text-transform: uppercase;
            padding: 1.5px 7px;
            border: 1.5px solid #000;
            border-radius: 3px;
          }

          /* Metadata Structured Box */
          .meta-box {
            border: 1.2px solid #000;
            border-radius: 4px;
            padding: 4px 6px;
            margin-bottom: 6px;
            font-size: ${is58 ? '8.5px' : '9.8px'};
          }
          .meta-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            gap: 4px;
            padding: 1px 0;
          }
          .meta-row + .meta-row {
            border-top: 1px dashed #bbb;
            margin-top: 1.5px;
            padding-top: 2px;
          }

          /* Structured Itemized Table */
          table.items-table {
            width: 100%;
            border-collapse: collapse;
          }
          table.items-table thead th {
            font-weight: 900;
            font-size: ${is58 ? '8px' : '9.5px'};
            text-transform: uppercase;
            padding: 4px 2px;
            border-top: 1.5px solid #000;
            border-bottom: 1.5px solid #000;
            text-align: right;
            background: #f5f5f5;
          }
          table.items-table thead th:first-child {
            text-align: left;
            padding-left: 0;
          }
          table.items-table thead th:nth-child(2) {
            text-align: center;
          }
          table.items-table tbody tr.item-row td {
            font-size: ${is58 ? '8.5px' : '10px'};
            border-bottom: 1px dotted #aaa;
          }
          table.items-table tbody tr.item-row:last-child td {
            border-bottom: 1.5px solid #000;
          }

          /* Totals & Savings Section */
          .totals-section {
            padding: 4px 0;
            font-size: ${is58 ? '9px' : '10.5px'};
          }
          .total-line {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 1.5px 0;
          }

          /* Hero Grand Total Box */
          .grand-total-box {
            border: 2px solid #000;
            border-radius: 5px;
            padding: ${is58 ? '4px 5px' : '6px 8px'};
            margin: 4px 0;
            background: #f8fafc;
          }
          .grand-total-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .pay-mode-pill {
            font-size: ${is58 ? '8.5px' : '10px'};
            font-weight: 900;
            text-transform: uppercase;
            background: #000;
            color: #fff;
            padding: 2px 6px;
            border-radius: 3px;
            display: inline-block;
          }
          .grand-total-amount {
            font-size: ${is58 ? '16px' : '20px'};
            font-weight: 900;
            letter-spacing: -0.3px;
          }
          .inclusive-note {
            font-size: ${is58 ? '7.5px' : '8.5px'};
            font-weight: 700;
            color: #222;
            margin-top: 2px;
            display: flex;
            justify-content: space-between;
          }

          /* GST Structured Box */
          .gst-box {
            border: 1px dashed #444;
            border-radius: 4px;
            padding: 3px 6px;
            margin: 4px 0;
            font-size: ${is58 ? '8px' : '9px'};
          }

          /* Invoice Barcode Container */
          .invoice-barcode-box {
            margin: 6px 0 4px 0;
            padding-top: 4px;
            border-top: 1px dashed #000;
            display: flex;
            flex-direction: column;
            align-items: center;
          }
          .invoice-barcode-box svg {
            max-width: ${is58 ? '46mm' : '60mm'};
            height: auto;
          }

          /* Footer */
          .footer-tamil {
            font-size: ${is58 ? '8.5px' : '10px'};
            font-weight: 800;
            margin-top: 4px;
            line-height: 1.35;
          }
          .footer-policy {
            font-size: ${is58 ? '7.5px' : '8.5px'};
            font-weight: 600;
            margin-top: 3px;
            padding: 3px 5px;
            border-top: 1px solid #ccc;
            line-height: 1.25;
          }
        </style>
      </head>
      <body>
        <!-- 1. STRUCTURED LOGO & STORE HEADER -->
        <div class="brand-header">
          <div class="logo-wrap">
            <img src="${logoSrc}" alt="Alan Logo" class="bill-logo" />
          </div>
          <div class="store-name">${storeTitle}</div>
          <div class="store-subtitle">${storeSubtitle}</div>
          <div class="store-info">${storeAddress}</div>
          <div class="store-info">Ph: ${storePhone}</div>
          <div class="gst-badge">GSTIN : ${gstin}</div>
        </div>

        <div class="doc-banner">
          <span>Cash Bill · Tax Invoice</span>
        </div>

        <!-- 2. STRUCTURED BILL METADATA BOX -->
        <div class="meta-box">
          <div class="meta-row">
            <span><span class="bold">BILL NO:</span> <span class="mono bold">${invoiceNo}</span></span>
            <span class="mono" style="font-size: ${is58 ? '7.5px' : '9px'};">${dateStr} ${timeStr}</span>
          </div>
          <div class="meta-row">
            <span><span class="bold">CUSTOMER:</span> ${customerName}</span>
            ${customerPhone ? `<span class="mono">${customerPhone}</span>` : ''}
          </div>
          <div class="meta-row">
            <span><span class="bold">CASHIER:</span> ${data.cashier || 'Staff'}</span>
            <span><span class="bold">ITEMS:</span> ${totalPcs} Pcs</span>
          </div>
        </div>

        <!-- 3. ITEMIZED GARMENT TABLE -->
        <table class="items-table">
          <thead>
            <tr>
              <th style="width: 39%;">Name</th>
              <th style="width: 11%;">Pcs</th>
              <th style="width: 16%;">MRP</th>
              <th style="width: 15%;">Rate</th>
              <th style="width: 19%;">Amt</th>
            </tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
          </tbody>
        </table>

        <!-- 4. TOTALS & SAVINGS -->
        <div class="totals-section">
          <div class="total-line">
            <span class="bold">TOTAL (${totalPcs} Pcs)</span>
            <span class="mono bold">MRP ₹${Math.round(totalMrp)}</span>
          </div>
          ${effectiveDiscount > 0 ? `
            <div class="total-line">
              <span class="bold">DISCOUNT / SAVED</span>
              <span class="mono bold">- ₹${effectiveDiscount}</span>
            </div>
          ` : ''}
        </div>

        <!-- 5. HERO PAYMENT & GRAND TOTAL BOX -->
        <div class="grand-total-box">
          <div class="grand-total-row">
            <div>
              <span class="pay-mode-pill">${data.paymentMethod || 'Cash'} Paid</span>
              <div class="mono bold" style="margin-top: 2px; font-size: ${is58 ? '8.5px' : '10px'};">
                Amt: ₹${Math.round(netTotal)}
              </div>
            </div>
            <div class="right">
              <div style="font-size: ${is58 ? '7.5px' : '8.5px'}; font-weight: 800; text-transform: uppercase;">Net Payable</div>
              <div class="grand-total-amount mono">Rs.${Math.round(netTotal)}</div>
            </div>
          </div>
          <div class="inclusive-note">
            <span>Inclusive of All Taxes.</span>
            ${effectiveDiscount > 0 ? `<span>You Saved ₹${effectiveDiscount}</span>` : ''}
          </div>
        </div>

        ${data.rewardInfo ? `
          <div style="border: 1.5px solid #000; border-radius: 4px; padding: 4px 6px; margin: 5px 0; font-size: ${is58 ? '8px' : '9.2px'}; background: #fafafa;">
            <div class="bold" style="text-transform: uppercase; border-bottom: 1px dashed #444; padding-bottom: 2px; margin-bottom: 2px;">
              ALAN REWARD REDEEMED (CONFIRMED)
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span>Campaign:</span>
              <span class="bold">${data.rewardInfo.campaignName}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span>Reward Ref:</span>
              <span class="mono bold">${data.rewardInfo.rewardCode}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span>Benefit (${data.rewardInfo.discountLabel || 'Promo'}):</span>
              <span class="mono bold">- ₹${Math.round(data.rewardInfo.discountAmount)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-weight: 900; border-top: 1px dashed #444; margin-top: 2px; padding-top: 2px;">
              <span>Final Payable:</span>
              <span class="mono">Rs.${Math.round(netTotal)}</span>
            </div>
          </div>
        ` : ''}

        ${data.claimedGift ? `
          <div style="border: 1.5px solid #000; border-radius: 4px; padding: 4px 6px; margin: 4px 0; font-size: ${is58 ? '8px' : '9.5px'};">
            <div class="bold">FREE GIFT CLAIMED: ${data.claimedGift}</div>
            <div>100% Price Minus Applied (₹0.00 Net)</div>
          </div>
        ` : ''}

        <!-- 6. GST BREAKDOWN BOX -->
        <div class="gst-box">
          <div style="display: flex; justify-content: space-between; font-weight: 700;">
            <span>5% Taxable Value:</span>
            <span class="mono">Rs.${taxableValue}</span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>CGST 2.50%: Rs.${halfGst}</span>
            <span>SGST 2.50%: Rs.${halfGst}</span>
          </div>
        </div>

        <!-- 7. SCANNABLE BOLD INVOICE BARCODE -->
        <div class="invoice-barcode-box">
          ${invoiceBarcodeSvg}
        </div>

        <!-- 8. FOOTER -->
        <div class="center footer-tamil">
          நன்றி மீண்டும் வருக! Thank you for shopping with us.
        </div>
        <div class="center footer-policy">
          ${data.footerMessage || 'Exchange Product Valid up to 3 Days from Billing Date.'}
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
        <div class="center store-name">ALAN MEN'S WEAR</div>
        <div class="center" style="font-size: 10px;">PREMIUM MENSWEAR STYLE</div>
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
          *** ALAN MEN'S WEAR • RETAIL POS ***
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
        <div class="center store-name">ALAN MEN'S WEAR</div>
        <div class="center" style="font-size: 10px;">PREMIUM MENSWEAR STYLE</div>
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
          *** ALAN MEN'S WEAR • RETAIL POS ***
        </div>
      </body>
    </html>
  `
}
