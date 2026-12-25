import { isCreditBill } from '@/components/InvoicePDF'

export function formatWhatsAppPhone(raw?: string | null): string {
  if (!raw) return ''
  const digits = String(raw).replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

export function getSmsUrl(phone: string | null | undefined, message: string): string {
  const formatted = formatWhatsAppPhone(phone)
  const target = formatted ? `+${formatted}` : ''
  return `sms:${target}?body=${encodeURIComponent(message)}`
}

export function getWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const formatted = formatWhatsAppPhone(phone)
  const encoded = encodeURIComponent(message)
  return formatted ? `https://wa.me/${formatted}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export function buildWhatsAppBillMessage(sale: any, settings: any, originUrl?: string): string {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const addr = [settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad'].filter(Boolean).join(', ')
  const carePhone = settings?.phone || '9010235773'
  const credit = isCreditBill(sale)

  const lines: string[] = [
    `*${shopName}*`,
    `${addr}`,
    `Customer Care: ${carePhone}`,
    `--------------------------------`,
    `*Invoice:* ${sale.invoice_number}`,
    `*Date:* ${sale.sale_date}`,
    `*Customer:* ${sale.customers?.name || 'Walk-in Customer'}`,
    `--------------------------------`,
    `*Items:*`,
  ]

  const items = Array.isArray(sale.sale_items) ? sale.sale_items : []
  items.forEach((it: any, idx: number) => {
    const qty = Number(it.quantity || 1)
    const tot = Number(it.total_amount || 0).toFixed(2)
    lines.push(`${idx + 1}. ${it.product_name} × ${qty} = ₹${tot}`)
  })

  lines.push(`--------------------------------`)
  const disc = Number(sale.discount_amount || 0)
  const gst = Number(sale.gst_amount || 0)
  if (disc > 0) lines.push(`Discount: -₹${disc.toFixed(2)}`)
  if (gst > 0) lines.push(`GST: ₹${gst.toFixed(2)}`)
  lines.push(`*Total Bill: ₹${Number(sale.total_amount || 0).toFixed(2)}*`)
  lines.push(`Paid (${String(sale.payment_method || 'cash').toUpperCase()}): ₹${Number(sale.paid_amount || 0).toFixed(2)}`)

  const due = Number(sale.outstanding_amount || 0)
  if (credit || due > 0) {
    lines.push(`*Balance Due: ₹${due.toFixed(2)}*`)
    if (sale.promised_payment_date) {
      lines.push(`*Promised Payment Date:* ${sale.promised_payment_date}`)
    }
    lines.push(``)
    lines.push(`_Credit Policy:_ Please pay via the UPI QR code on the bill and share the payment screenshot on *${carePhone}* with Invoice *${sale.invoice_number}*.`)
  }

  if (originUrl) {
    lines.push(``)
    lines.push(`View Bill & PDF: ${originUrl}/bill/${sale.id}`)
    if (sale.customer_id) {
      lines.push(`View Full Account & Balance: ${originUrl}/account/${sale.customer_id}`)
    }
  }

  lines.push(``)
  lines.push(`Thank you for shopping with *${shopName}*! Please visit again.`)
  return lines.join('\n')
}

export function getWhatsAppBillUrl(sale: any, settings: any, phoneOverride?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const msg = buildWhatsAppBillMessage(sale, settings, origin)
  return getWhatsAppUrl(phoneOverride ?? sale?.customers?.phone, msg)
}

export function buildCreditReminderMessage(
  customer: { id: string; name: string; phone?: string | null },
  balanceDue: number,
  promisedDate: string | null | undefined,
  settings: any,
  originUrl?: string
): string {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const carePhone = settings?.phone || '9010235773'
  const lines = [
    `Namaste *${customer.name}*,`,
    `Friendly payment reminder from *${shopName}* (Main Road, Kothur, Hyderabad).`,
    ``,
    `*Pending Balance:* ₹${Number(balanceDue || 0).toFixed(2)}`,
  ]
  if (promisedDate) {
    lines.push(`*Promised Payment Date:* ${promisedDate} (as discussed, payment is scheduled for this date)`)
  }
  lines.push(
    ``,
    `You can view all your bills, PDFs, paid history & UPI QR here:`,
    originUrl ? `${originUrl}/account/${customer.id}` : '',
    ``,
    `Please share your payment screenshot on *${carePhone}* after paying. Thank you!`
  )
  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n')
}

export function buildPaymentReceivedMessage(
  customer: { id?: string; name: string; phone?: string | null },
  amountPaid: number,
  newBalance: number,
  paymentDate: string,
  paymentMethod: string,
  settings: any,
  originUrl?: string
): string {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const carePhone = settings?.phone || '9010235773'
  const lines = [
    `Namaste *${customer.name}*,`,
    `Payment Received by *${shopName}*!`,
    ``,
    `*Amount Paid:* ₹${Number(amountPaid || 0).toFixed(2)} (${String(paymentMethod || 'cash').toUpperCase()})`,
    `*Date:* ${paymentDate}`,
    `*Remaining Balance:* ₹${Math.max(0, Number(newBalance || 0)).toFixed(2)}`,
  ]
  if (originUrl && customer.id) {
    lines.push(``, `View Updated Account & Bills: ${originUrl}/account/${customer.id}`)
  }
  lines.push(``, `Customer Care: ${carePhone}. Thank you for shopping with *${shopName}*!`)
  return lines.join('\n')
}
