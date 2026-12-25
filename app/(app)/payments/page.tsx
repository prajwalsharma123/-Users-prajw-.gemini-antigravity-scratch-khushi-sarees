'use client'
import { useEffect, useState } from 'react'
import { Customer, Supplier } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Plus, Wallet, X, Trash2, MessageCircle, MessageSquare } from 'lucide-react'
import { buildPaymentReceivedMessage, getSmsUrl, getWhatsAppUrl } from '@/lib/whatsapp'

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [tab, setTab] = useState<'all' | 'received' | 'paid'>('all')
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({
    payment_type: 'received' as 'received' | 'paid',
    customer_id: '',
    supplier_id: '',
    amount: '',
    payment_method: 'cash',
    payment_date: new Date().toISOString().split('T')[0],
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<any>(null)
  const [lastReceipt, setLastReceipt] = useState<{
    customer: Customer
    amount: number
    newBalance: number
    date: string
    method: string
  } | null>(null)

  async function loadAll() {
    setLoading(true)
    const [p, c, s, st] = await Promise.all([
      fetch('/api/payments').then(r => r.json()),
      fetch('/api/customers').then(r => r.json()),
      fetch('/api/suppliers').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()).catch(() => null),
    ])
    setPayments(Array.isArray(p) ? p : [])
    setCustomers(Array.isArray(c) ? c : [])
    setSuppliers(Array.isArray(s) ? s : [])
    setSettings(st)
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [])

  async function handleDelete(id: string) {
    if (!confirm('Delete this payment? This will reverse the customer/supplier balance update.')) return
    const res = await fetch(`/api/payments/${id}`, { method: 'DELETE' })
    if (res.ok) loadAll()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        customer_id: form.payment_type === 'received' ? (form.customer_id || null) : null,
        supplier_id: form.payment_type === 'paid' ? (form.supplier_id || null) : null,
        amount: parseFloat(form.amount) || 0,
      }),
    })
    setSaving(false)
    if (res.ok) {
      const amt = parseFloat(form.amount) || 0
      if (form.payment_type === 'received' && form.customer_id) {
        const cust = customers.find(c => c.id === form.customer_id)
        if (cust) {
          setLastReceipt({
            customer: cust,
            amount: amt,
            newBalance: Math.max(0, Number(cust.current_balance || 0) - amt),
            date: form.payment_date,
            method: form.payment_method,
          })
        }
      }
      setShowModal(false)
      setForm(f => ({ ...f, amount: '', notes: '' }))
      loadAll()
    }
  }

  const filtered = payments.filter(p => tab === 'all' || p.payment_type === tab)
  const totalReceived = payments.filter(p => p.payment_type === 'received').reduce((s, p) => s + (p.amount || 0), 0)
  const totalPaid = payments.filter(p => p.payment_type === 'paid').reduce((s, p) => s + (p.amount || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Payments & Collections</h1>
          <p className="text-sm text-stone-500 mt-0.5">Collect customer dues and record supplier payments</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2 w-fit">
          <Plus size={16} /> Record Payment
        </button>
      </div>

      {lastReceipt && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-900">
            <strong>Payment of {formatCurrency(lastReceipt.amount)} received from {lastReceipt.customer.name}!</strong> Remaining Balance: {formatCurrency(lastReceipt.newBalance)}
          </div>
          <div className="flex flex-wrap gap-2">
            {(() => {
              const origin = typeof window !== 'undefined' ? window.location.origin : ''
              const msg = buildPaymentReceivedMessage(
                lastReceipt.customer,
                lastReceipt.amount,
                lastReceipt.newBalance,
                lastReceipt.date,
                lastReceipt.method,
                settings,
                origin
              )
              return (
                <>
                  <a href={getWhatsAppUrl(lastReceipt.customer.phone, msg)} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5" style={{ background: '#16A34A' }}>
                    <MessageCircle size={13} /> Send Receipt (WhatsApp)
                  </a>
                  <a href={getSmsUrl(lastReceipt.customer.phone, msg)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 flex items-center gap-1.5">
                    <MessageSquare size={13} /> Send Receipt (SMS)
                  </a>
                  <button type="button" onClick={() => setLastReceipt(null)} className="p-1 text-emerald-700"><X size={14} /></button>
                </>
              )
            })()}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #16A34A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Total Received (Customers)</p>
          <p className="text-xl font-bold text-green-700 mt-1">{formatCurrency(totalReceived)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #DC2626' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Total Paid (Suppliers)</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(totalPaid)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(['all', 'received', 'paid'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${tab === t ? 'btn-primary' : 'btn-secondary'}`}
          >
            {t === 'all' ? 'All Payments' : t === 'received' ? 'Received (Customer)' : 'Paid (Supplier)'}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Party</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-stone-400">Loading payments…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-400">
                    <Wallet size={32} className="mx-auto mb-2 opacity-30" />
                    No payments recorded
                  </td>
                </tr>
              ) : (
                filtered.map(p => (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 text-stone-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${p.payment_type === 'received' ? 'badge-paid' : 'badge-credit'}`}>
                        {p.payment_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {p.customers?.name || p.suppliers?.name || '—'}
                    </td>
                    <td className="px-4 py-3 uppercase text-xs text-stone-500">{p.payment_method}</td>
                    <td className="px-4 py-3 text-stone-500">{p.notes || '—'}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${p.payment_type === 'received' ? 'text-green-700' : 'text-red-600'}`}>
                      {p.payment_type === 'received' ? '+' : '-'}{formatCurrency(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => handleDelete(p.id)} className="p-1.5 rounded hover:bg-red-50" title="Delete Payment">
                        <Trash2 size={14} className="text-red-500" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Record Payment</h2>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label>Payment Type *</label>
                <select value={form.payment_type} onChange={e => setForm({ ...form, payment_type: e.target.value as 'received' | 'paid' })}>
                  <option value="received">Received from Customer</option>
                  <option value="paid">Paid to Supplier</option>
                </select>
              </div>
              {form.payment_type === 'received' ? (
                <div>
                  <label>Customer *</label>
                  <select required value={form.customer_id} onChange={e => setForm({ ...form, customer_id: e.target.value })}>
                    <option value="">Select Customer</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} (Due: {formatCurrency(c.current_balance)})</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label>Supplier *</label>
                  <select required value={form.supplier_id} onChange={e => setForm({ ...form, supplier_id: e.target.value })}>
                    <option value="">Select Supplier</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} (Due: {formatCurrency(s.current_balance)})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label>Amount (₹) *</label>
                  <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
                </div>
                <div>
                  <label>Method *</label>
                  <select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                  </select>
                </div>
              </div>
              <div>
                <label>Date *</label>
                <input type="date" required value={form.payment_date} onChange={e => setForm({ ...form, payment_date: e.target.value })} />
              </div>
              <div>
                <label>Notes</label>
                <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
