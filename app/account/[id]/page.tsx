'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import { PhoneCall, MessageCircle, MapPin, FileText, Wallet, CalendarClock, CheckCircle2 } from 'lucide-react'

export default function PublicCustomerAccountPage() {
  const params = useParams<{ id: string }>()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/public/account/${params.id}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [params.id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#FAF7F0' }}>
        <div className="text-sm text-stone-500">Loading your account statement…</div>
      </div>
    )
  }

  if (!data?.customer) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: '#FAF7F0' }}>
        <h1 className="text-xl font-bold" style={{ color: '#6B1A1A' }}>Customer Account Not Found</h1>
        <p className="text-sm text-stone-500 mt-1">Please check your link or contact KHUSHI SAREES customer care.</p>
      </div>
    )
  }

  const { customer, sales, payments, settings, summary } = data
  const shopName = settings?.name || 'KHUSHI SAREES'
  const shopPhone = settings?.phone || '9010235773'
  const shopAddress = [settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad', settings?.state, settings?.pincode].filter(Boolean).join(', ')
  const waSupportUrl = `https://wa.me/91${shopPhone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${shopName}, I am ${customer.name}. Regarding my account balance (₹${Number(summary.balanceDue || 0).toFixed(2)}).`)}`

  return (
    <div className="min-h-screen py-5 px-3 sm:px-6" style={{ background: '#FAF7F0' }}>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="card overflow-hidden">
          <div className="px-6 py-5 text-white flex flex-col sm:flex-row justify-between gap-4" style={{ background: '#6B1A1A', borderBottom: '4px solid #D4AF37' }}>
            <div className="flex items-center gap-3.5">
              <img src="/logo.png" alt={shopName} className="w-20 h-14 rounded-lg object-contain bg-[#FAF5EB] p-1 border" style={{ borderColor: '#D4AF37' }} />
              <div>
                <h1 className="text-xl font-bold tracking-wide">{shopName}</h1>
                <p className="text-xs text-amber-100">{shopAddress}</p>
                <p className="text-xs text-amber-200 mt-0.5 font-medium">Customer Account &amp; Credit Statement</p>
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-xs text-amber-200 uppercase">Customer</div>
              <div className="text-lg font-bold">{customer.name}</div>
              {customer.phone && <div className="text-xs text-amber-100">{customer.phone}</div>}
            </div>
          </div>

          {/* Account Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-white">
            <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#E6DCD2]">
              <div className="text-xs text-stone-500">Total Billed / Purchased</div>
              <div className="text-xl font-bold mt-1" style={{ color: '#6B1A1A' }}>{formatCurrency(summary.totalBilled)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-700">Total Paid</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(summary.totalPaid)}</div>
            </div>
            <div className={`p-3.5 rounded-xl border ${summary.balanceDue > 0 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className={`text-xs ${summary.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                {summary.balanceDue > 0 ? 'Balance Due' : 'Account Status'}
              </div>
              <div className={`text-xl font-bold mt-1 ${summary.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                {summary.balanceDue > 0 ? formatCurrency(summary.balanceDue) : 'Cleared ✓'}
              </div>
              {summary.nextPromisedDate && summary.balanceDue > 0 && (
                <div className="mt-1.5 text-xs font-medium text-red-700 flex items-center gap-1">
                  <CalendarClock size={13} /> Promised Date: {formatDate(summary.nextPromisedDate)}
                </div>
              )}
            </div>
          </div>

          {/* UPI QR when balance due > 0 */}
          {summary.balanceDue > 0 && (
            <div className="p-4 bg-[#FAF7F0] border-t border-[#E6DCD2] flex flex-col sm:flex-row items-center gap-4">
              <img src="/upi-qr.png" alt="UPI Payment QR" className="w-28 h-28 rounded-lg border border-[#D4AF37] bg-white p-1" />
              <div className="text-xs space-y-1 text-center sm:text-left">
                <div className="font-bold text-sm" style={{ color: '#6B1A1A' }}>
                  Pay Balance Due ({formatCurrency(summary.balanceDue)}) Anytime via UPI
                </div>
                <p className="text-stone-600">
                  Scan this PhonePe / UPI QR code to pay your due amount. After payment, please share your screenshot on WhatsApp <strong>{shopPhone}</strong> for instant account update.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* All Bills Purchased */}
        <div className="card overflow-hidden">
          <div className="px-5 py-3 bg-[#FAF7F0] border-b border-[#E6DCD2] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText size={16} style={{ color: '#6B1A1A' }} />
              <h2 className="text-sm font-bold" style={{ color: '#6B1A1A' }}>All Bills Purchased ({sales.length})</h2>
            </div>
            <span className="text-xs text-stone-500">Tap View / PDF to open invoice</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-header text-left">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Bill Total</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5">Promised Date</th>
                  <th className="px-4 py-2.5 text-right">PDF / Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {sales.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-6 text-center text-stone-400">No bills recorded yet.</td></tr>
                ) : sales.map((s: any) => (
                  <tr key={s.id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 font-semibold text-[#6B1A1A]">{s.invoice_number}</td>
                    <td className="px-4 py-2.5 text-xs text-stone-500">{formatDate(s.sale_date)}</td>
                    <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(s.total_amount)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-700">{formatCurrency(s.paid_amount)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-red-600">
                      {Number(s.outstanding_amount || 0) > 0 ? formatCurrency(s.outstanding_amount) : <span className="text-emerald-600">Paid</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-stone-600">
                      {s.promised_payment_date ? formatDate(s.promised_payment_date) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link href={`/bill/${s.id}`} className="text-xs font-semibold underline" style={{ color: '#6B1A1A' }}>
                        View / PDF
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment History */}
        <div className="card overflow-hidden">
          <div className="px-5 py-3 bg-[#FAF7F0] border-b border-[#E6DCD2] flex items-center gap-2">
            <Wallet size={16} className="text-emerald-700" />
            <h2 className="text-sm font-bold text-emerald-800">Payments Recorded ({payments.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-header text-left">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Notes</th>
                  <th className="px-4 py-2.5 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-stone-400">No separate credit collections recorded yet.</td></tr>
                ) : payments.map((p: any) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 text-xs text-stone-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-2.5 uppercase text-xs font-semibold text-stone-700">{p.payment_method}</td>
                    <td className="px-4 py-2.5 text-xs text-stone-500">{p.notes || 'Payment received'}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 flex items-center justify-end gap-1">
                      <CheckCircle2 size={13} /> {formatCurrency(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Contact Shop */}
        <div className="card p-5" style={{ borderLeft: '4px solid #D4AF37' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold" style={{ color: '#6B1A1A' }}>Contact {shopName}</h2>
              <p className="text-xs text-stone-600 flex items-center gap-1.5">
                <MapPin size={13} style={{ color: '#6B1A1A' }} /> {shopAddress}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${shopPhone}`} className="btn-secondary text-xs flex items-center gap-1.5">
                <PhoneCall size={14} /> Call {shopPhone}
              </a>
              <a href={waSupportUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5" style={{ background: '#16A34A' }}>
                <MessageCircle size={14} /> WhatsApp Shop
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
