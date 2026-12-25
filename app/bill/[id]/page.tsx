'use client'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import JsBarcode from 'jsbarcode'
import { formatCurrency, formatDate } from '@/lib/utils'
import { downloadInvoicePDF, isCreditBill } from '@/components/InvoicePDF'
import { Download, Printer, Receipt, PhoneCall, MessageCircle, MapPin, FileText, CheckCircle2 } from 'lucide-react'

export default function PublicCustomerBillPage() {
  const params = useParams<{ id: string }>()
  const [sale, setSale] = useState<any>(null)
  const [customerBills, setCustomerBills] = useState<any[]>([])
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const barcodeRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/public/bill/${params.id}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d) {
          setSale(d.sale)
          setCustomerBills(Array.isArray(d.customerBills) ? d.customerBills : [])
          setSettings(d.settings)
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [params.id])

  useEffect(() => {
    if (!sale || !barcodeRef.current || !sale.invoice_number) return
    try {
      JsBarcode(barcodeRef.current, sale.invoice_number, {
        format: 'CODE128',
        width: 1.6,
        height: 40,
        displayValue: true,
        fontSize: 11,
        margin: 4,
        background: '#ffffff',
        lineColor: '#000000',
      })
    } catch {}
  }, [sale])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#FAF7F0' }}>
        <div className="text-sm text-stone-500">Loading your bill…</div>
      </div>
    )
  }

  if (!sale) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: '#FAF7F0' }}>
        <h1 className="text-xl font-bold" style={{ color: '#6B1A1A' }}>Bill Not Found</h1>
        <p className="text-sm text-stone-500 mt-1">Please check the link or contact KHUSHI SAREES customer care.</p>
      </div>
    )
  }

  const credit = isCreditBill(sale)
  const shopName = settings?.name || 'KHUSHI SAREES'
  const shopPhone = settings?.phone || '9010235773'
  const shopAddress = [settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad', settings?.state, settings?.pincode].filter(Boolean).join(', ')
  const waSupportUrl = `https://wa.me/91${shopPhone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hello ${shopName}, I have a query regarding Invoice ${sale.invoice_number}.`)}`

  const items = Array.isArray(sale.sale_items) ? sale.sale_items : []
  const subtotal = items.reduce((s: number, it: any) => s + Number(it.quantity || 1) * Number(it.unit_price || 0), 0)

  return (
    <div className="min-h-screen py-5 px-3 sm:px-6" style={{ background: '#FAF7F0' }}>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top Action Bar (PDF / Print / Contact) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt={shopName} className="w-14 h-9 rounded object-contain bg-[#FAF5EB] p-0.5 border border-[#D4AF37]" />
            <div>
              <div className="text-sm font-bold" style={{ color: '#6B1A1A' }}>{shopName}</div>
              <div className="text-[11px] text-stone-500">Customer Bill &amp; Purchase History</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => downloadInvoicePDF(sale, settings, 'a4')} className="btn-primary flex items-center gap-1.5 text-xs sm:text-sm">
              <Download size={15} /> Download A4 PDF
            </button>
            <button onClick={() => downloadInvoicePDF(sale, settings, 'thermal')} className="btn-secondary flex items-center gap-1.5 text-xs sm:text-sm">
              <Receipt size={15} /> Receipt PDF
            </button>
            <button onClick={() => window.print()} className="btn-secondary flex items-center gap-1.5 text-xs sm:text-sm">
              <Printer size={15} /> Print
            </button>
            {sale.customer_id && (
              <Link href={`/account/${sale.customer_id}`} className="btn-secondary flex items-center gap-1.5 text-xs sm:text-sm">
                <FileText size={15} /> Full Account &amp; Balance
              </Link>
            )}
          </div>
        </div>

        {/* Bill Card */}
        <div className="card overflow-hidden">
          <div className="px-6 py-5 text-white flex flex-col sm:flex-row justify-between gap-4" style={{ background: '#6B1A1A', borderBottom: '4px solid #D4AF37' }}>
            <div className="flex items-start gap-3">
              <img src="/logo.png" alt={shopName} className="w-24 h-16 rounded-lg object-contain bg-[#FAF5EB] p-1 flex-shrink-0 border" style={{ borderColor: '#D4AF37' }} />
              <div>
                <h1 className="text-xl font-bold tracking-wide">{shopName}</h1>
                <p className="text-xs text-amber-100 mt-0.5">{shopAddress}</p>
                <p className="text-[11px] italic mt-0.5" style={{ color: '#F5E096' }}>
                  {settings?.motto || 'Tradition • Style • You'}
                </p>
                <p className="text-xs text-amber-100/95 mt-1 font-medium">
                  Customer Care: {shopPhone}{settings?.gstin ? ` | GSTIN: ${settings.gstin}` : ''}
                </p>
              </div>
            </div>
            <div className="sm:text-right flex flex-col items-start sm:items-end justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-amber-200">Tax / Retail Invoice</div>
                <div className="text-lg font-bold">{sale.invoice_number}</div>
                <div className="text-xs text-amber-100">Date: {formatDate(sale.sale_date)}</div>
              </div>
              <div className="mt-2 bg-white rounded p-1">
                <svg ref={barcodeRef} />
              </div>
            </div>
          </div>

          {/* Credit / Balance Due UPI QR */}
          {credit && (
            <div className="p-4 bg-[#FAF7F0] border-b border-[#E6DCD2] flex flex-col sm:flex-row items-center gap-4">
              <img src="/upi-qr.png" alt="UPI Payment QR" className="w-28 h-28 rounded-lg border border-[#D4AF37] bg-white p-1" />
              <div className="text-xs space-y-1 text-center sm:text-left">
                <div className="font-bold text-sm" style={{ color: '#6B1A1A' }}>
                  Balance Due: {formatCurrency(sale.outstanding_amount || sale.total_amount)}
                  {sale.promised_payment_date && (
                    <span className="ml-2 text-xs font-semibold text-amber-800">
                      (Promised Date: {formatDate(sale.promised_payment_date)})
                    </span>
                  )}
                </div>
                <p className="text-stone-600">
                  Scan this PhonePe / UPI QR code to pay anytime. Please share your payment screenshot on WhatsApp <strong>{shopPhone}</strong> with Invoice <strong>{sale.invoice_number}</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Customer & Status */}
          <div className="px-6 py-4 border-b border-stone-100 flex flex-wrap justify-between gap-3 text-sm">
            <div>
              <div className="text-xs text-stone-400 uppercase">Billed To</div>
              <div className="font-semibold text-stone-800">{sale.customers?.name || 'Walk-in Customer'}</div>
              {sale.customers?.phone && <div className="text-xs text-stone-500">Phone: {sale.customers.phone}</div>}
            </div>
            <div className="text-right">
              <div className="text-xs text-stone-400 uppercase">Payment Status</div>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize mt-1 ${
                sale.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                <CheckCircle2 size={12} /> {sale.payment_status || 'paid'} ({sale.payment_method})
              </span>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header text-left">
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Item</th>
                  <th className="px-4 py-2.5 text-center">Qty</th>
                  <th className="px-4 py-2.5 text-right">Rate</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((it: any, idx: number) => (
                  <tr key={it.id || idx}>
                    <td className="px-4 py-2.5 text-stone-400">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-stone-800">{it.product_name}</td>
                    <td className="px-4 py-2.5 text-center">{it.quantity}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(it.unit_price)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(it.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="px-6 py-4 bg-[#FAF7F0] border-t border-[#E6DCD2] flex flex-col items-end space-y-1 text-sm">
            <div className="flex justify-between w-full sm:w-64 text-stone-600">
              <span>Subtotal</span><span>{formatCurrency(subtotal)}</span>
            </div>
            {Number(sale.discount_amount || 0) > 0 && (
              <div className="flex justify-between w-full sm:w-64 text-red-600">
                <span>Discount</span><span>-{formatCurrency(sale.discount_amount)}</span>
              </div>
            )}
            {Number(sale.gst_amount || 0) > 0 && (
              <div className="flex justify-between w-full sm:w-64 text-stone-600">
                <span>GST</span><span>{formatCurrency(sale.gst_amount)}</span>
              </div>
            )}
            <div className="flex justify-between w-full sm:w-64 text-base font-bold pt-1 border-t border-[#E6DCD2]" style={{ color: '#6B1A1A' }}>
              <span>Grand Total</span><span>{formatCurrency(sale.total_amount)}</span>
            </div>
            <div className="flex justify-between w-full sm:w-64 text-emerald-700">
              <span>Amount Paid</span><span>{formatCurrency(sale.paid_amount)}</span>
            </div>
            {Number(sale.outstanding_amount || 0) > 0 && (
              <div className="flex justify-between w-full sm:w-64 text-red-600 font-semibold">
                <span>Balance Due</span><span>{formatCurrency(sale.outstanding_amount)}</span>
              </div>
            )}
          </div>
        </div>

        {/* All Bills Purchased by This Customer */}
        {customerBills.length > 0 && (
          <div className="card overflow-hidden print:hidden">
            <div className="px-5 py-3 bg-[#FAF7F0] border-b border-[#E6DCD2] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText size={16} style={{ color: '#6B1A1A' }} />
                <h2 className="text-sm font-bold" style={{ color: '#6B1A1A' }}>
                  All Bills Purchased ({customerBills.length})
                </h2>
              </div>
              <span className="text-xs text-stone-500">Tap any bill to view or download PDF</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="table-header text-left">
                  <tr>
                    <th className="px-4 py-2">Invoice #</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2 text-right">Total</th>
                    <th className="px-4 py-2 text-right">Balance</th>
                    <th className="px-4 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {customerBills.map((b: any) => (
                    <tr key={b.id} className={b.id === sale.id ? 'bg-amber-50/70' : 'hover:bg-stone-50'}>
                      <td className="px-4 py-2.5 font-semibold text-[#6B1A1A]">
                        {b.invoice_number} {b.id === sale.id && <span className="text-[10px] ml-1 px-1.5 py-0.5 rounded bg-[#6B1A1A] text-white">Viewing</span>}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-stone-500">{formatDate(b.sale_date)}</td>
                      <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(b.total_amount)}</td>
                      <td className="px-4 py-2.5 text-right text-xs font-semibold text-red-600">
                        {Number(b.outstanding_amount || 0) > 0 ? formatCurrency(b.outstanding_amount) : 'Paid'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link href={`/bill/${b.id}`} className="text-xs font-semibold underline" style={{ color: '#6B1A1A' }}>
                          View / PDF
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Contact Shop Card */}
        <div className="card p-5 print:hidden" style={{ borderLeft: '4px solid #D4AF37' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold" style={{ color: '#6B1A1A' }}>Need Help? Contact {shopName}</h2>
              <p className="text-xs text-stone-600 flex items-center gap-1.5">
                <MapPin size={13} style={{ color: '#6B1A1A' }} /> {shopAddress}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${shopPhone}`}
                className="btn-secondary text-xs flex items-center gap-1.5"
              >
                <PhoneCall size={14} /> Call {shopPhone}
              </a>
              <a
                href={waSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
                style={{ background: '#16A34A' }}
              >
                <MessageCircle size={14} /> WhatsApp Shop
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
