'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Customer, Sale, Expense } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ArrowLeft, Phone, MapPin, Mail, AlertCircle, CreditCard, ShoppingBag, Wallet, MessageCircle, MessageSquare, CalendarClock, Share2 } from 'lucide-react'
import {
  buildCreditReminderMessage,
  buildPaymentReceivedMessage,
  getSmsUrl,
  getWhatsAppUrl,
} from '@/lib/whatsapp'
import Link from 'next/link'

interface Payment {
  id: string
  payment_date: string
  amount: number
  payment_method: string
  notes?: string
}

interface CustomerDetail {
  customer: Customer
  sales: Sale[]
  payments: Payment[]
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [data, setData] = useState<CustomerDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [showPayModal, setShowPayModal] = useState(false)
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'cash', notes: '', payment_date: new Date().toISOString().split('T')[0] })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [settings, setSettings] = useState<any>(null)
  const [promisedDate, setPromisedDate] = useState('')
  const [savingPromise, setSavingPromise] = useState(false)
  const [lastPaymentReceipt, setLastPaymentReceipt] = useState<{
    amount: number
    newBalance: number
    date: string
    method: string
  } | null>(null)

  useEffect(() => {
    fetchData()
    fetch('/api/settings').then(r => r.json()).then(s => setSettings(s)).catch(() => {})
  }, [id])

  async function fetchData() {
    setLoading(true)
    const res = await fetch(`/api/customers/${id}`)
    const d = await res.json()
    setData(d)
    if (d?.customer?.promised_payment_date) {
      setPromisedDate(d.customer.promised_payment_date)
    }
    setLoading(false)
  }

  async function handleSavePromisedDate() {
    setSavingPromise(true)
    await fetch(`/api/customers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ promised_payment_date: promisedDate || null }),
    })
    setSavingPromise(false)
    fetchData()
  }

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    setError('')
    const res = await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payment_type: 'received',
        customer_id: id,
        amount: parseFloat(payForm.amount),
        payment_method: payForm.payment_method,
        payment_date: payForm.payment_date,
        notes: payForm.notes,
        reference_type: 'customer',
      }),
    })
    if (!res.ok) {
      const d = await res.json()
      setError(d.error || 'Failed to record payment')
      setSaving(false)
      return
    }
    const amt = parseFloat(payForm.amount)
    const newBal = Math.max(0, Number(data.customer.current_balance || 0) - amt)
    setLastPaymentReceipt({
      amount: amt,
      newBalance: newBal,
      date: payForm.payment_date,
      method: payForm.payment_method,
    })
    setShowPayModal(false)
    setPayForm({ amount: '', payment_method: 'cash', notes: '', payment_date: new Date().toISOString().split('T')[0] })
    fetchData()
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-center text-gray-400">Loading...</div>
  if (!data) return <div className="p-6 text-center text-red-500">Customer not found</div>

  const { customer, sales, payments } = data

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Back */}
      <Link href="/customers" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
        <ArrowLeft size={14} /> Back to Customers
      </Link>

      {lastPaymentReceipt && (
        <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-900">
            <strong>Payment of {formatCurrency(lastPaymentReceipt.amount)} recorded!</strong> New balance: {formatCurrency(lastPaymentReceipt.newBalance)}. Notify {customer.name} now:
          </div>
          <div className="flex flex-wrap gap-2">
            {(() => {
              const origin = typeof window !== 'undefined' ? window.location.origin : ''
              const msg = buildPaymentReceivedMessage(
                customer,
                lastPaymentReceipt.amount,
                lastPaymentReceipt.newBalance,
                lastPaymentReceipt.date,
                lastPaymentReceipt.method,
                settings,
                origin
              )
              return (
                <>
                  <a href={getWhatsAppUrl(customer.phone, msg)} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5" style={{ background: '#16A34A' }}>
                    <MessageCircle size={13} /> Send Receipt (WhatsApp)
                  </a>
                  <a href={getSmsUrl(customer.phone, msg)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 flex items-center gap-1.5">
                    <MessageSquare size={13} /> Send Receipt (SMS)
                  </a>
                </>
              )
            })()}
          </div>
        </div>
      )}

      {/* Customer Info Card */}
      <div className="card p-5 mb-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold"
              style={{ background: '#6B1A1A' }}>
              {customer.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{customer.name}</h1>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500">
                {customer.phone && <span className="flex items-center gap-1"><Phone size={13} />{customer.phone}</span>}
                {customer.email && <span className="flex items-center gap-1"><Mail size={13} />{customer.email}</span>}
                {customer.city && <span className="flex items-center gap-1"><MapPin size={13} />{customer.city}</span>}
              </div>
              {customer.gstin && <div className="text-xs text-gray-400 mt-1">GSTIN: {customer.gstin}</div>}
            </div>
          </div>

          {/* Outstanding Balance */}
          <div className="text-right">
            {(customer.current_balance || 0) > 0 ? (
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2 text-red-600">
                  <AlertCircle size={16} />
                  <span className="text-sm font-medium">Outstanding Balance</span>
                </div>
                <div className="text-3xl font-bold text-red-600">{formatCurrency(customer.current_balance)}</div>
                <button
                  className="btn-primary flex items-center gap-2 text-sm"
                  onClick={() => setShowPayModal(true)}
                >
                  <Wallet size={14} /> Collect Payment
                </button>
              </div>
            ) : (
              <div>
                <div className="text-sm text-green-600 font-medium">No Outstanding Balance</div>
                <div className="text-2xl font-bold text-green-600">Cleared ✓</div>
              </div>
            )}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-gray-100">
          <div>
            <div className="text-xs text-gray-500">Total Purchases</div>
            <div className="text-lg font-bold" style={{ color: '#6B1A1A' }}>{formatCurrency(customer.total_purchases || 0)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Opening Balance</div>
            <div className="text-lg font-bold text-gray-700">{formatCurrency(customer.opening_balance || 0)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Total Invoices</div>
            <div className="text-lg font-bold text-gray-700">{sales.length}</div>
          </div>
        </div>

        {/* Credit Reminder, Promised Payment Date & Customer Account Share */}
        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarClock size={15} style={{ color: '#6B1A1A' }} />
            <span className="text-xs font-medium text-gray-600">Promised Payment Date:</span>
            <input
              type="date"
              value={promisedDate}
              onChange={e => setPromisedDate(e.target.value)}
              className="w-40 text-xs"
            />
            <button
              type="button"
              onClick={handleSavePromisedDate}
              disabled={savingPromise}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              {savingPromise ? 'Saving…' : 'Save Date'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(() => {
              const origin = typeof window !== 'undefined' ? window.location.origin : ''
              const reminderMsg = buildCreditReminderMessage(
                customer,
                customer.current_balance || 0,
                promisedDate || (customer as any).promised_payment_date,
                settings,
                origin
              )
              const acctMsg = `Namaste ${customer.name}, view all your KHUSHI SAREES bills, PDFs, paid history & balance here: ${origin}/account/${customer.id}`
              return (
                <>
                  <a href={getWhatsAppUrl(customer.phone, acctMsg)} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs flex items-center gap-1.5">
                    <Share2 size={13} /> Share Account Link
                  </a>
                  {(customer.current_balance || 0) > 0 && (
                    <>
                      <a href={getWhatsAppUrl(customer.phone, reminderMsg)} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5" style={{ background: '#16A34A' }}>
                        <MessageCircle size={13} /> Reminder (WhatsApp)
                      </a>
                      <a href={getSmsUrl(customer.phone, reminderMsg)} className="btn-secondary text-xs flex items-center gap-1.5">
                        <MessageSquare size={13} /> Reminder (SMS)
                      </a>
                    </>
                  )}
                </>
              )
            })()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales History */}
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <ShoppingBag size={16} style={{ color: '#6B1A1A' }} />
            <h2 className="font-semibold text-gray-800">Sales History</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-2">Invoice</th>
                <th className="text-left px-4 py-2">Date</th>
                <th className="text-right px-4 py-2">Amount</th>
                <th className="text-center px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {sales.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-6 text-gray-400">No sales yet</td></tr>
              ) : sales.map(s => (
                <tr key={s.id} className="border-t border-gray-100 hover:bg-amber-50">
                  <td className="px-4 py-2 font-mono text-xs">{s.invoice_number}</td>
                  <td className="px-4 py-2 text-gray-500">{formatDate(s.sale_date)}</td>
                  <td className="px-4 py-2 text-right font-medium">{formatCurrency(s.total_amount)}</td>
                  <td className="px-4 py-2 text-center">
                    <span className={`badge-${s.payment_status} text-xs px-2 py-0.5 rounded-full`}>
                      {s.payment_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Payment History */}
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard size={16} style={{ color: '#6B1A1A' }} />
              <h2 className="font-semibold text-gray-800">Payment History</h2>
            </div>
            <button
              className="btn-primary text-xs py-1 px-3 flex items-center gap-1"
              onClick={() => setShowPayModal(true)}
            >
              <Wallet size={12} /> Collect
            </button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-2">Date</th>
                <th className="text-right px-4 py-2">Amount</th>
                <th className="text-left px-4 py-2">Method</th>
                <th className="text-left px-4 py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-6 text-gray-400">No payments yet</td></tr>
              ) : payments.map(p => (
                <tr key={p.id} className="border-t border-gray-100 hover:bg-amber-50">
                  <td className="px-4 py-2 text-gray-500">{formatDate(p.payment_date)}</td>
                  <td className="px-4 py-2 text-right font-medium text-green-700">{formatCurrency(p.amount)}</td>
                  <td className="px-4 py-2">
                    <span className="text-xs capitalize px-2 py-0.5 rounded bg-blue-50 text-blue-700">{p.payment_method}</span>
                  </td>
                  <td className="px-4 py-2 text-gray-400 text-xs">{p.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collect Payment Modal */}
      {showPayModal && (
        <div className="modal-overlay" onClick={() => setShowPayModal(false)}>
          <div className="modal-box max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-1" style={{ color: '#6B1A1A' }}>Collect Payment</h2>
            <p className="text-sm text-gray-500 mb-4">From: <strong>{customer.name}</strong></p>
            {(customer.current_balance || 0) > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                <AlertCircle size={16} className="text-red-500" />
                <span className="text-sm text-red-700">Outstanding: <strong>{formatCurrency(customer.current_balance)}</strong></span>
              </div>
            )}
            <form onSubmit={handlePayment} className="space-y-4">
              {error && <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</div>}
              <div>
                <label>Amount *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={payForm.amount}
                  onChange={e => setPayForm({ ...payForm, amount: e.target.value })}
                  placeholder="Enter amount"
                />
              </div>
              <div>
                <label>Payment Date</label>
                <input
                  type="date"
                  value={payForm.payment_date}
                  onChange={e => setPayForm({ ...payForm, payment_date: e.target.value })}
                />
              </div>
              <div>
                <label>Payment Method</label>
                <select value={payForm.payment_method} onChange={e => setPayForm({ ...payForm, payment_method: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label>Notes</label>
                <input value={payForm.notes} onChange={e => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Reference / notes" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1" disabled={saving}>
                  {saving ? 'Saving...' : 'Record Payment'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setShowPayModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
