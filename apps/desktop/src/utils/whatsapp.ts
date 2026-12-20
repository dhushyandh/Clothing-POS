import type { Sale } from '../stores/posStore'

export function formatWhatsAppReceipt(sale: Sale): string {
  const itemsList = sale.items
    .map((item) => `• ${item.productName} (x${item.qty}) - ₹${item.total.toFixed(0)}`)
    .join('\n')

  const giftSection = sale.giftItemAllocated
    ? `\n🎁 *FREE GIFT CLAIMED:*\n${sale.giftItemAllocated}\n`
    : ''

  const couponLine = sale.couponCode
    ? `🏷️ *Coupon (${sale.couponCode}):* -₹${(sale.couponDiscount || 0).toFixed(2)}\n`
    : ''

  return `🌟 *ALAN* 🌟
----------------------------------------
*DIGITAL E-RECEIPT / TAX INVOICE*
----------------------------------------
🧾 *Bill No:* ${sale.invoiceNo}
📅 *Date:* ${sale.date}
👤 *Customer:* ${sale.customerName}
💳 *Payment:* ${sale.paymentMethod}
----------------------------------------
🛍️ *ITEMS PURCHASED:*
${itemsList}
----------------------------------------
💵 *Subtotal:* ₹${sale.subtotal.toFixed(2)}
${sale.billDiscount > 0 ? `🏷️ *Total Discount:* -₹${sale.billDiscount.toFixed(2)}\n` : ''}${couponLine}📊 *GST (Included):* ₹${sale.taxTotal.toFixed(2)}
💰 *GRAND TOTAL:* ₹${sale.grandTotal.toLocaleString('en-IN')}
----------------------------------------${giftSection}
📍 *Store:* No. 42, Main Bazaar Road, Opp. Clock Tower
📞 *Contact:* +91 98400 98400
GSTIN: 33AABCS1234F1Z5

✨ *Exchange Policy:* Garments in original condition can be exchanged within 7 days with this digital WhatsApp bill.
_Thank you for shopping at ALAN!_`
}

export function cleanIndianPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return digits
  return digits
}

export function openWhatsAppReceipt(sale: Sale, customPhone?: string): { success: boolean; url: string } {
  const phoneToUse = customPhone || sale.customerPhone || ''
  const cleanPhone = cleanIndianPhoneNumber(phoneToUse)
  const message = formatWhatsAppReceipt(sale)
  const encodedText = encodeURIComponent(message)

  let waUrl = `https://wa.me/?text=${encodedText}`
  if (cleanPhone && cleanPhone.length >= 10) {
    waUrl = `https://wa.me/${cleanPhone}?text=${encodedText}`
  }

  // Open in browser / WhatsApp Desktop
  window.open(waUrl, '_blank')
  return { success: true, url: waUrl }
}
