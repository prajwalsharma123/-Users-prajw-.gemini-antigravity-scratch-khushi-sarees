'use client'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import JsBarcode from 'jsbarcode'

function makeInvoiceBarcodeImage(invoiceNo: string): string {
  const canvas = document.createElement('canvas')
  JsBarcode(canvas, invoiceNo || 'KHUSHI-BILL', {
    format: 'CODE128',
    width: 1.8,
    height: 44,
    displayValue: true,
    fontSize: 12,
    margin: 4,
    background: '#ffffff',
    lineColor: '#000000',
  })
  return canvas.toDataURL('image/png')
}

async function loadImageDataUrl(src: string): Promise<string | null> {
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Image load failed'))
      img.src = src
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || 300
    canvas.height = img.naturalHeight || 300
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export function isCreditBill(sale: any): boolean {
  if (!sale) return false
  return (
    sale.payment_method === 'credit' ||
    sale.payment_status === 'credit' ||
    sale.payment_status === 'partial' ||
    Number(sale.outstanding_amount || 0) > 0
  )
}

export async function downloadInvoicePDF(sale: any, settings: any, format: 'a4' | 'thermal' = 'a4') {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const addressParts = [
    settings?.address || 'Main Road, Kothur',
    settings?.city || 'Hyderabad',
    settings?.state,
    settings?.pincode,
  ].filter(Boolean)
  const shopAddr = addressParts.join(', ')
  const customerCare = settings?.phone || '9010235773'
  const motto = settings?.motto || 'We Are Always Here For You — Quality Fashion & Trusted Value'
  const credit = isCreditBill(sale)

  const barcodeImg = makeInvoiceBarcodeImage(sale.invoice_number)
  const [upiQrImg, logoImg] = await Promise.all([
    credit ? loadImageDataUrl('/upi-qr.png') : Promise.resolve(null),
    loadImageDataUrl('/logo.png'),
  ])

  if (format === 'thermal') {
    const itemCount = (sale.sale_items || []).length
    const height = Math.max(240, (credit ? 215 : 160) + itemCount * 11)
    const doc = new jsPDF({ unit: 'mm', format: [80, height] })

    let y = 6
    if (logoImg) {
      doc.addImage(logoImg, 'PNG', 26, y, 28, 18)
      y += 21
    } else {
      y += 3
    }
    doc.setFontSize(13)
    doc.setFont('helvetica', 'bold')
    doc.text(shopName, 40, y, { align: 'center' })
    y += 4.5
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'normal')
    if (shopAddr) { doc.text(shopAddr, 40, y, { align: 'center', maxWidth: 70 }); y += 6 }
    doc.text(`Customer Care: ${customerCare}`, 40, y, { align: 'center' }); y += 3.8
    if (settings?.gstin) { doc.text(`GSTIN: ${settings.gstin}`, 40, y, { align: 'center' }); y += 3.8 }

    // UPI Payment QR at TOP of thermal bill ONLY for credit bills
    if (credit && upiQrImg) {
      y += 1.5
      doc.setDrawColor(107, 26, 26)
      doc.roundedRect(5, y, 70, 52, 1.5, 1.5)
      y += 4
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.5)
      doc.text('CREDIT SALE — PAY ANYTIME VIA UPI', 40, y, { align: 'center' })
      y += 2
      doc.addImage(upiQrImg, 'PNG', 26, y, 28, 28)
      y += 30
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.3)
      doc.text('Scan this for payment while paying for', 40, y, { align: 'center' }); y += 3.2
      doc.text('the product. Share payment screenshot on', 40, y, { align: 'center' }); y += 3.2
      doc.setFont('helvetica', 'bold')
      doc.text(`Customer Care: ${customerCare}`, 40, y, { align: 'center' }); y += 3.5
      doc.text(`Balance Due: Rs.${Number(sale.outstanding_amount || sale.total_amount || 0).toFixed(2)}`, 40, y, { align: 'center' })
      y += 5
    }

    doc.text('------------------------------------------', 40, y, { align: 'center' })
    y += 4.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(`Inv: ${sale.invoice_number}`, 5, y)
    doc.text(`Date: ${sale.sale_date}`, 75, y, { align: 'right' })
    y += 4
    doc.text(`Cust: ${sale.customers?.name || 'Walk-in'}`, 5, y)
    y += 4
    doc.text('------------------------------------------', 40, y, { align: 'center' })
    y += 4.5

    for (const item of sale.sale_items || []) {
      doc.setFont('helvetica', 'bold')
      doc.text(item.product_name, 5, y, { maxWidth: 70 })
      y += 4
      doc.setFont('helvetica', 'normal')
      doc.text(`${item.quantity} x Rs.${Number(item.unit_price).toFixed(2)}`, 5, y)
      doc.text(`Rs.${Number(item.total_amount).toFixed(2)}`, 75, y, { align: 'right' })
      y += 5
    }

    doc.text('------------------------------------------', 40, y, { align: 'center' })
    y += 4.5
    doc.text('Subtotal:', 5, y); doc.text(`Rs.${Number(sale.subtotal || 0).toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    if (sale.discount_amount > 0) {
      doc.text('Discount:', 5, y); doc.text(`-Rs.${Number(sale.discount_amount).toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    }
    if (sale.gst_amount > 0) {
      doc.text('GST:', 5, y); doc.text(`Rs.${Number(sale.gst_amount).toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    }
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text('TOTAL BILL:', 5, y); doc.text(`Rs.${Number(sale.total_amount || 0).toFixed(2)}`, 75, y, { align: 'right' }); y += 5
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(`Received (${(sale.payment_method || '').toUpperCase()}):`, 5, y); doc.text(`Rs.${Number(sale.paid_amount || 0).toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    if (sale.outstanding_amount > 0) {
      doc.setFont('helvetica', 'bold')
      doc.text('Balance Due:', 5, y); doc.text(`Rs.${Number(sale.outstanding_amount).toFixed(2)}`, 75, y, { align: 'right' }); y += 5
    }

    y += 3
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text('KHUSHI SAREES', 40, y, { align: 'center' })
    y += 2
    doc.addImage(barcodeImg, 'PNG', 12, y, 56, 15)
    y += 18
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.8)
    if (credit) {
      doc.text(`Credit Policy: Pay via QR & send screenshot to ${customerCare}.`, 40, y, { align: 'center', maxWidth: 70 })
      y += 6
    } else {
      doc.text(`Amount Received. Customer Care: ${customerCare}`, 40, y, { align: 'center' })
      y += 4
    }
    doc.text('Thank you for shopping with KHUSHI SAREES!', 40, y, { align: 'center' })
    y += 3.5
    doc.text('Please visit again!', 40, y, { align: 'center' })
    doc.save(`${sale.invoice_number}-receipt.pdf`)
    return
  }

  // A4 Format
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  // Maroon Header + Gold Accent Strip
  doc.setFillColor(107, 26, 26)
  doc.rect(0, 0, 210, 34, 'F')
  doc.setFillColor(212, 175, 55)
  doc.rect(0, 34, 210, 1.5, 'F')

  const textX = logoImg ? 45 : 14
  if (logoImg) {
    doc.setFillColor(250, 245, 235)
    doc.roundedRect(12, 6, 30, 20, 2, 2, 'F')
    doc.addImage(logoImg, 'PNG', 13, 7, 28, 18)
  }

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text(shopName, textX, 15)

  doc.setFontSize(8.8)
  doc.setFont('helvetica', 'normal')
  if (shopAddr) doc.text(shopAddr, textX, 21)
  const contactLine = [`Customer Care: ${customerCare}`, settings?.gstin ? `GSTIN: ${settings.gstin}` : ''].filter(Boolean).join('  |  ')
  doc.text(contactLine, textX, 26.5)
  doc.setFontSize(7.5)
  doc.setTextColor(245, 224, 150)
  doc.text(motto.slice(0, 72), textX, 31.5)

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.text('TAX INVOICE', 196, 15, { align: 'right' })
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Invoice #: ${sale.invoice_number}`, 196, 21.5, { align: 'right' })
  doc.text(`Date: ${sale.sale_date}`, 196, 27, { align: 'right' })

  let cursorY = 41

  // UPI Payment QR Card at TOP of A4 Bill ONLY for credit/outstanding bills
  if (credit && upiQrImg) {
    doc.setFillColor(250, 247, 240)
    doc.setDrawColor(184, 150, 12)
    doc.roundedRect(14, cursorY, 182, 37, 2, 2, 'FD')

    doc.addImage(upiQrImg, 'PNG', 18, cursorY + 3, 31, 31)

    doc.setTextColor(107, 26, 26)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.text('CREDIT SALE — SCAN & PAY ANYTIME', 54, cursorY + 8.5)

    doc.setTextColor(40, 40, 40)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text('Scan this QR code for payment while paying for the product.', 54, cursorY + 14.5)
    doc.text(`Share payment screenshot on Customer Care / WhatsApp: ${customerCare}`, 54, cursorY + 20)
    doc.text(`Please mention Invoice # ${sale.invoice_number} when sending screenshot.`, 54, cursorY + 25.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(185, 28, 28)
    doc.text(`Balance Due: Rs.${Number(sale.outstanding_amount || sale.total_amount || 0).toFixed(2)}`, 54, cursorY + 32.5)

    cursorY += 43
  }

  // Bill To & Payment Status Box
  doc.setTextColor(30, 30, 30)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('Bill To:', 14, cursorY)
  doc.setFont('helvetica', 'normal')
  doc.text(sale.customers?.name || 'Walk-in Customer', 14, cursorY + 5.5)
  if (sale.customers?.phone) doc.text(`Phone: ${sale.customers.phone}`, 14, cursorY + 10.5)
  if (sale.customers?.address) doc.text(sale.customers.address, 14, cursorY + 15.5)

  doc.text(`Payment Method: ${(sale.payment_method || 'cash').toUpperCase()}`, 196, cursorY + 5.5, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.text(`Status: ${(sale.payment_status || 'paid').toUpperCase()}`, 196, cursorY + 11, { align: 'right' })
  doc.setFont('helvetica', 'normal')

  const rows = (sale.sale_items || []).map((item: any, idx: number) => [
    idx + 1,
    item.product_name,
    item.quantity,
    `Rs.${Number(item.unit_price).toFixed(2)}`,
    `${item.discount_percent || 0}%`,
    `${item.gst_rate || 0}%`,
    `Rs.${Number(item.total_amount).toFixed(2)}`,
  ])

  autoTable(doc, {
    startY: cursorY + 22,
    head: [['#', 'Product', 'Qty', 'MRP / Rate', 'Disc', 'GST', 'Amount']],
    body: rows,
    headStyles: { fillColor: [107, 26, 26], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 240] },
    styles: { fontSize: 9, cellPadding: 3 },
  })

  const finalY = (doc as any).lastAutoTable.finalY + 10

  // Bottom Left: KHUSHI SAREES Bill Barcode
  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(107, 26, 26)
  doc.text('KHUSHI SAREES — Bill Barcode', 14, finalY)
  doc.addImage(barcodeImg, 'PNG', 14, finalY + 3, 64, 17)

  // Bottom Right: Totals
  doc.setTextColor(30, 30, 30)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Subtotal:', 140, finalY)
  doc.text(`Rs.${Number(sale.subtotal || 0).toFixed(2)}`, 196, finalY, { align: 'right' })
  doc.text('Discount:', 140, finalY + 6)
  doc.text(`-Rs.${Number(sale.discount_amount || 0).toFixed(2)}`, 196, finalY + 6, { align: 'right' })
  doc.text('GST:', 140, finalY + 12)
  doc.text(`Rs.${Number(sale.gst_amount || 0).toFixed(2)}`, 196, finalY + 12, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(107, 26, 26)
  doc.text('Grand Total:', 140, finalY + 20)
  doc.text(`Rs.${Number(sale.total_amount || 0).toFixed(2)}`, 196, finalY + 20, { align: 'right' })

  doc.setTextColor(30, 30, 30)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Amount Received:', 140, finalY + 27)
  doc.text(`Rs.${Number(sale.paid_amount || 0).toFixed(2)}`, 196, finalY + 27, { align: 'right' })
  if (Number(sale.outstanding_amount || 0) > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(185, 28, 28)
  }
  doc.text('Outstanding Balance:', 140, finalY + 33)
  doc.text(`Rs.${Number(sale.outstanding_amount || 0).toFixed(2)}`, 196, finalY + 33, { align: 'right' })

  // Credit Policy & Customer Care Box
  const termsY = Math.min(254, finalY + 42)
  doc.setDrawColor(225, 218, 204)
  doc.setFillColor(250, 247, 240)
  doc.roundedRect(14, termsY, 182, credit ? 18 : 13, 1.5, 1.5, 'FD')
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(107, 26, 26)
  doc.text(credit ? 'CREDIT POLICY & CUSTOMER CARE TERMS' : 'PAYMENT CONFIRMATION & CUSTOMER CARE', 18, termsY + 5)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(60, 60, 60)
  if (credit) {
    doc.text(
      `This is a credit sale bill. Balance due: Rs.${Number(sale.outstanding_amount || sale.total_amount || 0).toFixed(2)}. Scan the UPI QR code at the top to pay anytime`,
      18,
      termsY + 10
    )
    doc.text(
      `and share the payment screenshot on Customer Care / WhatsApp: ${customerCare} (Ref: ${sale.invoice_number}).`,
      18,
      termsY + 14.5
    )
  } else {
    doc.text(
      `Bill amount of Rs.${Number(sale.total_amount || 0).toFixed(2)} is received. Customer Care & Support: ${customerCare} (Ref: ${sale.invoice_number}).`,
      18,
      termsY + 10
    )
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(107, 26, 26)
  doc.text(`Thank you for shopping with ${shopName}! Please visit again at ${shopAddr}.`, 105, 282, { align: 'center' })

  doc.save(`${sale.invoice_number}.pdf`)
}
