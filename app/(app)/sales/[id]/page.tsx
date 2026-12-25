'use client'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import JsBarcode from 'jsbarcode'
import { formatCurrency, formatDate } from '@/lib/utils'
import { downloadInvoicePDF, isCreditBill } from '@/components/InvoicePDF'
import { buildWhatsAppBillMessage, getWhatsAppBillUrl } from '@/lib/whatsapp'
import { ArrowLeft, Download, Printer, Receipt, Volume2, VolumeX, PhoneCall, Edit2, X, MessageCircle, Copy, Check } from 'lucide-react'

function buildBillSpeechText(sale: any, settings: any, includeItems = false): string {
  const shopName = settings?.name || 'KHUSHI SAREES'
  const addr = [settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad'].filter(Boolean).join(', ')
  const phone = settings?.phone || '9010235773'
  const phoneSpoken = phone.split('').join(' ')
  const credit = isCreditBill(sale)
  const total = Number(sale.total_amount || 0).toFixed(0)
  const paid = Number(sale.paid_amount || 0).toFixed(0)
  const due = Number(sale.outstanding_amount || sale.total_amount || 0).toFixed(0)

  const itemSummary = includeItems && Array.isArray(sale.sale_items) && sale.sale_items.length > 0
    ? ` Items purchased: ${sale.sale_items.map((i: any) => `${i.quantity} ${i.product_name}`).join(', ')}.`
    : ''

  if (credit) {
    return (
      `Thank you for shopping with ${shopName}, ${addr}. ` +
      `Invoice number ${sale.invoice_number}.${itemSummary} ` +
      `This is a credit sale bill. The actual total amount of this bill is ${total} rupees. ` +
      `Amount received is ${paid} rupees, and the balance amount to be paid is ${due} rupees. ` +
      `Credit policy: The UPI QR code is shared at the top of this bill. You can make the payment anytime, ` +
      `and please make sure to share the payment screenshot on our customer care mobile number ${phoneSpoken} ` +
      `with your bill number for confirmation. Thank you for shopping with ${shopName}. Please visit again!`
    )
  }

  return (
    `Thank you for shopping with ${shopName}, ${addr}. ` +
    `Invoice number ${sale.invoice_number}.${itemSummary} ` +
    `The total amount of this bill is ${total} rupees, and the payment is received via ${sale.payment_method || 'cash'}. ` +
    `For any help, you can always reach our customer care number ${phoneSpoken} and refer to this bill number anytime. ` +
    `Thank you for shopping with ${shopName}. Please visit again!`
  )
}

export default function SaleDetailPage() {
  const params = useParams<{ id: string }>()
  const [sale, setSale] = useState<any>(null)
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [speaking, setSpeaking] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState({
    sale_date: '',
    payment_method: 'cash',
    paid_amount: '',
    discount_amount: '',
    notes: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [copiedBill, setCopiedBill] = useState(false)
  const barcodeRef = useRef<SVGSVGElement | null>(null)
  const autoSpokenRef = useRef(false)
  const autoWaRef = useRef(false)

  useEffect(() => {
    try {
      setAutoSpeak(localStorage.getItem('khushi_auto_speak_bill') === '1')
    } catch {}
    fetch(`/api/invoice/${params.id}`)
      .then(r => r.json())
      .then(d => {
        setSale(d.sale)
        setSettings(d.settings)
        if (d.sale?.customers?.phone) setWhatsappPhone(d.sale.customers.phone)
        setLoading(false)
      })
      .catch(() => setLoading(false))
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [params.id])

  useEffect(() => {
    if (!sale) return
    if (barcodeRef.current && sale.invoice_number) {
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
    }

    if (autoSpeak && !autoSpokenRef.current) {
      autoSpokenRef.current = true
      speakBill(false)
    }

    if (!autoWaRef.current && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search)
      if (sp.get('whatsapp') === '1') {
        autoWaRef.current = true
        const url = getWhatsAppBillUrl(sale, settings, sale.customers?.phone)
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    }
  }, [sale, autoSpeak])

  function speakBill(includeItems = false) {
    if (!sale || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const text = buildBillSpeechText(sale, settings, includeItems)
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'en-IN'
    utter.rate = 0.95
    utter.pitch = 1
    const voices = window.speechSynthesis.getVoices()
    const preferred = voices.find(v => /en-IN|india/i.test(v.lang + v.name)) || voices.find(v => v.lang.startsWith('en'))
    if (preferred) utter.voice = preferred
    utter.onstart = () => setSpeaking(true)
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utter)
  }

  function stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
  }

  function toggleAutoSpeak(checked: boolean) {
    setAutoSpeak(checked)
    try { localStorage.setItem('khushi_auto_speak_bill', checked ? '1' : '0') } catch {}
  }

  function openEditBill() {
    if (!sale) return
    setEditForm({
      sale_date: sale.sale_date || '',
      payment_method: sale.payment_method || 'cash',
      paid_amount: String(sale.paid_amount ?? 0),
      discount_amount: String(sale.discount_amount ?? 0),
      notes: sale.notes || '',
    })
    setShowEditModal(true)
  }

  async function handleSaveBillEdit(e: React.FormEvent) {
    e.preventDefault()
    setSavingEdit(true)
    const res = await fetch(`/api/sales/${params.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sale_date: editForm.sale_date,
        payment_method: editForm.payment_method,
        paid_amount: parseFloat(editForm.paid_amount) || 0,
        discount_amount: parseFloat(editForm.discount_amount) || 0,
        notes: editForm.notes,
      }),
    })
    setSavingEdit(false)
    if (res.ok) {
      const updated = await res.json()
      setSale(updated)
      setShowEditModal(false)
    }
  }

  if (loading) return <div className="p-8 text-center text-stone-400">Loading invoice…</div>
  if (!sale) return <div className="p-8 text-center text-red-500">Invoice not found</div>

  const credit = isCreditBill(sale)
  const customerCare = settings?.phone || '9010235773'
  const speechPreview = buildBillSpeechText(sale, settings, false)

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/sales" className="flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900">
          <ArrowLeft size={16} /> Back to Sales
        </Link>
        <div className="flex flex-wrap gap-2">
          <button onClick={openEditBill} className="btn-secondary flex items-center gap-2 text-sm">
            <Edit2 size={15} /> Edit Bill / Payment
          </button>
          <button onClick={() => downloadInvoicePDF(sale, settings, 'a4')} className="btn-primary flex items-center gap-2 text-sm">
            <Download size={15} /> Download A4 PDF
          </button>
          <button onClick={() => downloadInvoicePDF(sale, settings, 'thermal')} className="btn-secondary flex items-center gap-2 text-sm">
            <Receipt size={15} /> Thermal 80mm PDF
          </button>
          <button onClick={() => window.print()} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer size={15} /> Print
          </button>
          <a
            href={getWhatsAppBillUrl(sale, settings, whatsappPhone)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-md font-semibold text-white shadow-sm"
            style={{ background: '#16A34A' }}
          >
            <MessageCircle size={15} /> Send on WhatsApp
          </a>
        </div>
      </div>

      {/* Direct WhatsApp Billing Card */}
      <div className="card p-4 space-y-2.5 print:hidden" style={{ borderLeft: '4px solid #16A34A' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="text-green-600 flex-shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-green-800">Direct WhatsApp Billing</h2>
              <p className="text-xs text-stone-500">Share this itemized bill{credit ? ' + UPI payment instructions' : ''} directly to the customer on WhatsApp</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="tel"
              value={whatsappPhone}
              onChange={e => setWhatsappPhone(e.target.value)}
              placeholder="Customer WhatsApp (10 digits)"
              className="sm:w-52 text-xs"
            />
            <a
              href={getWhatsAppBillUrl(sale, settings, whatsappPhone)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
              style={{ background: '#16A34A' }}
            >
              <MessageCircle size={14} /> Send Bill Now
            </a>
            <button
              type="button"
              onClick={() => {
                const msg = buildWhatsAppBillMessage(sale, settings, typeof window !== 'undefined' ? window.location.origin : '')
                navigator.clipboard?.writeText(msg)
                setCopiedBill(true)
                setTimeout(() => setCopiedBill(false), 2000)
              }}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              {copiedBill ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
              {copiedBill ? 'Copied!' : 'Copy Bill'}
            </button>
          </div>
        </div>
      </div>

      {/* Bill Voice Announcement Controls */}
      <div className="card p-4 space-y-3 print:hidden" style={{ borderLeft: '4px solid #D4AF37' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Volume2 size={18} style={{ color: '#6B1A1A' }} />
            <div>
              <h2 className="text-sm font-bold" style={{ color: '#6B1A1A' }}>Bill Voice Announcement System</h2>
              <p className="text-xs text-stone-500">Dictate bill amount, payment status, credit policy &amp; customer care ({customerCare})</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!speaking ? (
              <>
                <button onClick={() => speakBill(false)} className="btn-primary text-xs flex items-center gap-1.5">
                  <Volume2 size={14} /> Speak Bill Announcement
                </button>
                <button onClick={() => speakBill(true)} className="btn-secondary text-xs flex items-center gap-1.5">
                  <Volume2 size={14} /> Dictate With Items
                </button>
              </>
            ) : (
              <button onClick={stopSpeaking} className="btn-secondary text-xs flex items-center gap-1.5 text-red-600 border-red-400">
                <VolumeX size={14} /> Stop Voice
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-stone-600 cursor-pointer ml-2" style={{ marginBottom: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={autoSpeak}
                onChange={e => toggleAutoSpeak(e.target.checked)}
              />
              Auto-speak bills
            </label>
          </div>
        </div>
        <div className="text-xs text-stone-600 bg-stone-50 rounded-lg p-2.5 border border-stone-100 italic">
          &ldquo;{speechPreview}&rdquo;
        </div>
      </div>

      {/* Formal Luxury Invoice Card */}
      <div className="card overflow-hidden">
        {/* Maroon + Gold Shop Banner */}
        <div className="px-8 py-6 text-white flex flex-col sm:flex-row justify-between gap-4" style={{ background: '#6B1A1A', borderBottom: '4px solid #D4AF37' }}>
          <div className="flex items-start gap-4">
            <img src="/logo.png" alt="KHUSHI SAREES" className="w-24 h-16 rounded-xl object-contain bg-[#FAF5EB] p-1 flex-shrink-0 border" style={{ borderColor: '#D4AF37' }} />
            <div>
              <h1 className="text-2xl font-bold tracking-wide">{settings?.name || 'KHUSHI SAREES'}</h1>
              <p className="text-sm text-amber-100 mt-1">
                {[settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad', settings?.state, settings?.pincode].filter(Boolean).join(', ')}
              </p>
              <p className="text-xs italic mt-1" style={{ color: '#F5E096' }}>
                {settings?.motto || 'We Are Always Here For You — Quality Fashion & Trusted Value'}
              </p>
              <p className="text-xs text-amber-100/95 mt-1 font-medium">
                Customer Care / WhatsApp: {customerCare}{settings?.gstin ? `  |  GSTIN: ${settings.gstin}` : ''}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#D4AF37' }}>Tax Invoice</div>
            <div className="text-2xl font-bold mt-1">{sale.invoice_number}</div>
            <div className="text-sm text-amber-100 mt-1">Date: {formatDate(sale.sale_date)}</div>
            <span className={`inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-semibold capitalize badge-${sale.payment_status}`}>
              {sale.payment_status}
            </span>
          </div>
        </div>

        <div className="p-8 space-y-6">
          {/* TOP OF BILL: UPI Payment QR ONLY when customer took product in credit / has balance due */}
          {credit && (
            <div className="rounded-xl p-5 flex flex-col sm:flex-row items-center gap-5 border-2" style={{ background: '#FAF7F0', borderColor: '#D4AF37' }}>
              <img
                src="/upi-qr.png"
                alt="KHUSHI SAREES UPI Payment QR"
                className="w-36 h-36 bg-white p-1.5 rounded-lg border border-stone-200 flex-shrink-0"
              />
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                  Credit Sale Bill — Pay Anytime via UPI
                </div>
                <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>
                  Balance Due: {formatCurrency(sale.outstanding_amount || sale.total_amount)}
                </h2>
                <p className="text-sm font-medium text-stone-800">
                  Scan this QR code for payment while paying for the product.
                </p>
                <p className="text-xs font-semibold text-stone-700 flex items-center justify-center sm:justify-start gap-1.5">
                  <PhoneCall size={13} style={{ color: '#6B1A1A' }} />
                  Share payment screenshot on Customer Care / WhatsApp: <strong>{customerCare}</strong> (Ref: {sale.invoice_number})
                </p>
              </div>
            </div>
          )}

          {/* Customer & Payment Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-stone-50/70 p-4 rounded-lg border border-stone-100">
            <div>
              <p className="text-xs font-semibold text-stone-400 uppercase">Bill To</p>
              <p className="font-semibold text-stone-800 mt-1">{sale.customers?.name || 'Walk-in Customer'}</p>
              {sale.customers?.phone && <p className="text-stone-600">Phone: {sale.customers.phone}</p>}
              {sale.customers?.address && <p className="text-stone-600">{sale.customers.address}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-stone-400 uppercase">Payment Details</p>
              <p className="text-stone-700 mt-1">Method: <strong className="uppercase">{sale.payment_method}</strong></p>
              <p className="text-stone-700">Status: <strong className="uppercase">{sale.payment_status}</strong></p>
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
                  <th className="px-4 py-2.5 text-right">MRP / Rate</th>
                  <th className="px-4 py-2.5 text-right">Disc</th>
                  <th className="px-4 py-2.5 text-right">GST</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(sale.sale_items || []).map((item: any, i: number) => (
                  <tr key={item.id} className={i % 2 === 1 ? 'bg-stone-50/40' : ''}>
                    <td className="px-4 py-3 text-stone-500">{i + 1}</td>
                    <td className="px-4 py-3 font-medium">{item.product_name}</td>
                    <td className="px-4 py-3 text-center">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                    <td className="px-4 py-3 text-right">{item.discount_percent || 0}%</td>
                    <td className="px-4 py-3 text-right">{item.gst_rate || 0}%</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(item.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom Barcode & Totals */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-4 border-t" style={{ borderColor: '#EDE9DF' }}>
            <div className="p-3 rounded-lg border border-stone-200 bg-white">
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: '#6B1A1A' }}>
                KHUSHI SAREES Bill Barcode
              </div>
              <svg ref={barcodeRef} className="max-w-[220px] h-14" />
            </div>

            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-stone-600"><span>Subtotal</span><span>{formatCurrency(sale.subtotal)}</span></div>
              <div className="flex justify-between text-stone-600"><span>Discount</span><span className="text-red-600">-{formatCurrency(sale.discount_amount)}</span></div>
              <div className="flex justify-between text-stone-600"><span>GST</span><span>{formatCurrency(sale.gst_amount)}</span></div>
              <div className="flex justify-between text-base font-bold pt-2 border-t" style={{ color: '#6B1A1A' }}>
                <span>Grand Total</span><span>{formatCurrency(sale.total_amount)}</span>
              </div>
              <div className="flex justify-between text-green-700"><span>Amount Received</span><span>{formatCurrency(sale.paid_amount)}</span></div>
              {sale.outstanding_amount > 0 && (
                <div className="flex justify-between font-bold text-red-600">
                  <span>Balance Due</span><span>{formatCurrency(sale.outstanding_amount)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Credit Terms / Payment Confirmation & Customer Care */}
          <div className="p-4 rounded-lg border border-stone-200 text-xs space-y-1" style={{ background: '#FAF7F0' }}>
            <div className="font-bold uppercase tracking-wider" style={{ color: '#6B1A1A' }}>
              {credit ? 'Credit Policy & Customer Care Terms' : 'Payment Confirmation & Customer Care'}
            </div>
            {credit ? (
              <p className="text-stone-700 leading-relaxed">
                This is a credit sale bill for <strong>{formatCurrency(sale.total_amount)}</strong> (Balance Due: <strong>{formatCurrency(sale.outstanding_amount || sale.total_amount)}</strong>).
                You can scan the UPI QR code at the top of this bill to pay anytime, and please make sure to share the payment screenshot on our Customer Care / WhatsApp number{' '}
                <strong>{customerCare}</strong> citing Invoice <strong>{sale.invoice_number}</strong>.
              </p>
            ) : (
              <p className="text-stone-700 leading-relaxed">
                The amount of <strong>{formatCurrency(sale.total_amount)}</strong> for this bill is received via <strong className="uppercase">{sale.payment_method}</strong>.
                You can refer to Invoice <strong>{sale.invoice_number}</strong> anytime by contacting Customer Care at <strong>{customerCare}</strong>.
              </p>
            )}
          </div>

          {sale.notes && (
            <div className="pt-2 text-xs text-stone-500">
              <strong>Notes:</strong> {sale.notes}
            </div>
          )}

          <div className="pt-4 border-t text-center text-xs font-medium" style={{ color: '#6B1A1A' }}>
            Thank you for shopping with {settings?.name || 'KHUSHI SAREES'}! Please visit again at {settings?.address || 'Main Road, Kothur'}, {settings?.city || 'Hyderabad'}.
          </div>
        </div>
      </div>

      {/* Edit Bill / Payment Modal */}
      {showEditModal && (
        <div className="modal-overlay print:hidden" onClick={() => setShowEditModal(false)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Edit Bill: {sale.invoice_number}</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveBillEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label>Invoice Date</label><input type="date" required value={editForm.sale_date} onChange={e => setEditForm({ ...editForm, sale_date: e.target.value })} /></div>
                <div>
                  <label>Payment Method</label>
                  <select value={editForm.payment_method} onChange={e => setEditForm({ ...editForm, payment_method: e.target.value })}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                    <option value="credit">Credit</option>
                    <option value="mixed">Partial / Mixed</option>
                  </select>
                </div>
                <div><label>Discount (₹)</label><input type="number" step="0.01" min="0" value={editForm.discount_amount} onChange={e => setEditForm({ ...editForm, discount_amount: e.target.value })} /></div>
                <div><label>Amount Paid (₹)</label><input type="number" step="0.01" min="0" value={editForm.paid_amount} onChange={e => setEditForm({ ...editForm, paid_amount: e.target.value })} /></div>
              </div>
              <div><label>Notes</label><textarea rows={2} value={editForm.notes} onChange={e => setEditForm({ ...editForm, notes: e.target.value })} /></div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={savingEdit} className="btn-primary">{savingEdit ? 'Saving…' : 'Update Bill'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
