'use client'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import JsBarcode from 'jsbarcode'

function makeReceiptBarcode(code: string): string {
  const canvas = document.createElement('canvas')
  JsBarcode(canvas, code || 'SAL-RECEIPT', {
    format: 'CODE128',
    width: 1.7,
    height: 40,
    displayValue: true,
    fontSize: 11,
    margin: 4,
    background: '#ffffff',
    lineColor: '#000000',
  })
  return canvas.toDataURL('image/png')
}

export function getSalaryReceiptNo(record: any): string {
  return record?.receipt_number || `SAL-${String(record?.id || '').slice(0, 6).toUpperCase()}`
}

export function formatSalaryMonth(dateStr: string): string {
  if (!dateStr) return '—'
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  } catch {
    return dateStr
  }
}

export function downloadSalaryReceiptPDF(record: any, settings: any, format: 'a4' | 'thermal' = 'a4') {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const shopAddr = [
    settings?.address || 'Main Road, Kothur',
    settings?.city || 'Hyderabad',
    settings?.state,
  ].filter(Boolean).join(', ')
  const receiptNo = getSalaryReceiptNo(record)
  const empName = record?.employees?.name || 'Employee'
  const empDesig = record?.employees?.designation || 'Staff'
  const empPhone = record?.employees?.phone || ''
  const monthLabel = formatSalaryMonth(record?.salary_month)
  const basic = Number(record?.basic_salary || 0)
  const adv = Number(record?.advance_deduction || 0)
  const net = Number(record?.net_salary ?? Math.max(0, basic - adv))
  const paid = Number(record?.paid_amount || 0)
  const pending = Math.max(0, net - paid)
  const payDate = record?.payment_date || new Date().toISOString().split('T')[0]
  const barcodeImg = makeReceiptBarcode(receiptNo)

  if (format === 'thermal') {
    const doc = new jsPDF({ unit: 'mm', format: [80, 175] })
    let y = 10
    doc.setFontSize(13)
    doc.setFont('helvetica', 'bold')
    doc.text(shopName, 40, y, { align: 'center' })
    y += 4.5
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'normal')
    doc.text(shopAddr, 40, y, { align: 'center', maxWidth: 70 })
    y += 6
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('SALARY PAYMENT RECEIPT', 40, y, { align: 'center' })
    y += 4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text('------------------------------------------', 40, y, { align: 'center' })
    y += 4.5
    doc.text(`Receipt: ${receiptNo}`, 5, y)
    doc.text(`Date: ${payDate}`, 75, y, { align: 'right' })
    y += 4
    doc.text(`Employee: ${empName}`, 5, y); y += 4
    doc.text(`Role: ${empDesig}`, 5, y); y += 4
    doc.text(`Salary Month: ${monthLabel}`, 5, y); y += 4
    doc.text('------------------------------------------', 40, y, { align: 'center' })
    y += 4.5
    doc.text('Basic Salary:', 5, y); doc.text(`Rs.${basic.toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    doc.text('Advance Deduction:', 5, y); doc.text(`-Rs.${adv.toFixed(2)}`, 75, y, { align: 'right' }); y += 4
    doc.text('Net Payable:', 5, y); doc.text(`Rs.${net.toFixed(2)}`, 75, y, { align: 'right' }); y += 4.5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.text('AMOUNT PAID:', 5, y); doc.text(`Rs.${paid.toFixed(2)}`, 75, y, { align: 'right' }); y += 4.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(`Method: ${(record?.payment_method || 'cash').toUpperCase()}`, 5, y)
    if (pending > 0) doc.text(`Pending: Rs.${pending.toFixed(2)}`, 75, y, { align: 'right' })
    y += 5
    if (record?.notes) {
      doc.text(`Notes: ${record.notes}`, 5, y, { maxWidth: 70 })
      y += 6
    }
    doc.addImage(barcodeImg, 'PNG', 12, y, 56, 14)
    y += 18
    doc.text('Employee Sign: _______________', 5, y)
    y += 6
    doc.text('Authorized Sign: _____________', 5, y)
    doc.save(`${receiptNo}-salary-receipt.pdf`)
    return
  }

  // A4 Salary Slip PDF
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFillColor(107, 26, 26)
  doc.rect(0, 0, 210, 34, 'F')
  doc.setFillColor(212, 175, 55)
  doc.rect(0, 34, 210, 1.5, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text(shopName, 14, 15)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(shopAddr, 14, 21.5)
  if (settings?.phone) doc.text(`Phone: ${settings.phone}`, 14, 27)

  doc.setFontSize(13)
  doc.setFont('helvetica', 'bold')
  doc.text('SALARY PAYMENT RECEIPT', 196, 15, { align: 'right' })
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.text(`Receipt #: ${receiptNo}`, 196, 21.5, { align: 'right' })
  doc.text(`Payment Date: ${payDate}`, 196, 27, { align: 'right' })

  // Employee Details Box
  doc.setFillColor(250, 247, 240)
  doc.setDrawColor(230, 224, 210)
  doc.roundedRect(14, 42, 182, 26, 2, 2, 'FD')

  doc.setTextColor(107, 26, 26)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('Employee Details', 18, 49)

  doc.setTextColor(30, 30, 30)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text(`Name: ${empName}`, 18, 56)
  doc.text(`Designation: ${empDesig}`, 18, 62)
  if (empPhone) doc.text(`Phone: ${empPhone}`, 110, 56)
  doc.text(`Salary Month: ${monthLabel}`, 110, 62)

  autoTable(doc, {
    startY: 75,
    head: [['Description', 'Amount (INR)']],
    body: [
      ['Basic Monthly Salary', `Rs.${basic.toFixed(2)}`],
      ['Less: Advance / Deduction', `-Rs.${adv.toFixed(2)}`],
      ['Net Salary Payable', `Rs.${net.toFixed(2)}`],
      [`Amount Paid (${(record?.payment_method || 'cash').toUpperCase()})`, `Rs.${paid.toFixed(2)}`],
      ['Remaining Pending Balance', `Rs.${pending.toFixed(2)}`],
    ],
    headStyles: { fillColor: [107, 26, 26], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 240] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    styles: { fontSize: 10, cellPadding: 4 },
  })

  const finalY = (doc as any).lastAutoTable.finalY + 12
  if (record?.notes) {
    doc.setFontSize(9)
    doc.setTextColor(80, 80, 80)
    doc.text(`Notes: ${record.notes}`, 14, finalY)
  }

  const signY = finalY + 18
  doc.addImage(barcodeImg, 'PNG', 14, signY - 6, 58, 15)

  doc.setTextColor(50, 50, 50)
  doc.setFontSize(9)
  doc.text('_________________________', 95, signY + 8)
  doc.text('Employee Signature', 103, signY + 13)
  doc.text('_________________________', 152, signY + 8)
  doc.text('Authorized Signatory', 159, signY + 13)

  doc.setFontSize(8.5)
  doc.setTextColor(120, 120, 120)
  doc.text(`${shopName} — ${shopAddr}`, 105, 280, { align: 'center' })

  doc.save(`${receiptNo}-salary-slip.pdf`)
}
