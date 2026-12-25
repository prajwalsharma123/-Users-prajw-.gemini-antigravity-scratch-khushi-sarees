'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Supplier, Purchase } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ArrowLeft, Phone, MapPin, Mail, AlertCircle, CreditCard, Package, Wallet } from 'lucide-react'
import Link from 'next/link'

interface Payment {
  id: string
  payment_date: string
  amount: number
  payment_method: string
  notes?: string
}

interface SupplierDetail {
  supplier: Supplier
  purchases: Purchase[]
  payments: Payment[]
}

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<SupplierDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [showPayModal, setShowPayModal] = useState(false)
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'cash', notes: '', payment_date: new Date().toISOString().split('T')[0] })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { fetchData() }, [id])

  async function fetchData() {
    setLoading(true)
    const res = await fetch(`/api/suppliers/${id}`)
    const d = await res.json()
    setData(d)
    setLoading(false)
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
        payment_type: 'paid',
        supplier_id: id,
        amount: parseFloat(payForm.amount),
        payment_method: payForm.payment_method,
        payment_date: payForm.payment_date,
        notes: payForm.notes,
        reference_type: 'supplier',
      }),
    })
    if (!res.ok) {
      const d = await res.json()
      setError(d.error || 'Failed to record payment')
      setSaving(false)
      return
    }
    setShowPayModal(false)
    setPayForm({ amount: '', payment_method: 'cash', notes: '', payment_date: new Date().toISOString().split('T')[0] })
    fetchData()
    setSaving(false)
  }

  if (loading) return <div className="p-6 text-center text-gray-400">Loading...</div>
  if (!data) return <div className="p-6 text-center text-red-500">Supplier not found</div>

  const { supplier, purchases, payments } = data

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <Link href="/suppliers" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
        <ArrowLeft size={14} /> Back to Suppliers
      </Link>

      {/* Supplier Info Card */}
      <div className="card p-5 mb-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold"
              style={{ background: '#6B1A1A' }}>
              {supplier.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{supplier.name}</h1>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500">
                {supplier.phone && <span className="flex items-center gap-1"><Phone size={13} />{supplier.phone}</span>}
                {supplier.email && <span className="flex items-center gap-1"><Mail size={13} />{supplier.email}</span>}
                {supplier.city && <span className="flex items-center gap-1"><MapPin size={13} />{supplier.city}{supplier.state ? `, ${supplier.state}` : ''}</span>}
              </div>
              {supplier.gstin && <div className="text-xs text-gray-400 mt-1">GSTIN: {supplier.gstin}</div>}
            </div>
          </div>

          {/* Outstanding Balance */}
          <div className="text-right">
            {(supplier.current_balance || 0) > 0 ? (
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-2 text-red-600">
                  <AlertCircle size={16} />
                  <span className="text-sm font-medium">Amount Payable</span>
                </div>
                <div className="text-3xl font-bold text-red-600">{formatCurrency(supplier.current_balance)}</div>
                <button
                  className="btn-primary flex items-center gap-2 text-sm"
                  onClick={() => setShowPayModal(true)}
                >
                  <Wallet size={14} /> Pay Supplier
                </button>
              </div>
            ) : (
              <div>
                <div className="text-sm text-green-600 font-medium">No Payable Balance</div>
                <div className="text-2xl font-bold text-green-600">Cleared ✓</div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-gray-100">
          <div>
            <div className="text-xs text-gray-500">Total Purchases</div>
            <div className="text-lg font-bold" style={{ color: '#6B1A1A' }}>{formatCurrency(supplier.total_purchases || 0)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Opening Balance</div>
            <div className="text-lg font-bold text-gray-700">{formatCurrency(supplier.opening_balance || 0)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Total Bills</div>
            <div className="text-lg font-bold text-gray-700">{purchases.length}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Purchase History */}
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <Package size={16} style={{ color: '#6B1A1A' }} />
            <h2 className="font-semibold text-gray-800">Purchase History</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-2">Bill No.</th>
                <th className="text-left px-4 py-2">Date</th>
                <th className="text-right px-4 py-2">Amount</th>
                <th className="text-center px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {purchases.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-6 text-gray-400">No purchases yet</td></tr>
              ) : purchases.map(p => (
                <tr key={p.id} className="border-t border-gray-100 hover:bg-amber-50">
                  <td className="px-4 py-2 font-mono text-xs">{p.bill_number || '—'}</td>
                  <td className="px-4 py-2 text-gray-500">{formatDate(p.purchase_date)}</td>
                  <td className="px-4 py-2 text-right font-medium">{formatCurrency(p.total_amount)}</td>
                  <td className="px-4 py-2 text-center">
                    <span className={`badge-${p.payment_status} text-xs px-2 py-0.5 rounded-full`}>
                      {p.payment_status}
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
              <h2 className="font-semibold text-gray-800">Payments Made</h2>
            </div>
            <button className="btn-primary text-xs py-1 px-3 flex items-center gap-1" onClick={() => setShowPayModal(true)}>
              <Wallet size={12} /> Pay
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
                  <td className="px-4 py-2 text-right font-medium text-blue-700">{formatCurrency(p.amount)}</td>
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

      {/* Pay Supplier Modal */}
      {showPayModal && (
        <div className="modal-overlay" onClick={() => setShowPayModal(false)}>
          <div className="modal-box max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-1" style={{ color: '#6B1A1A' }}>Pay Supplier</h2>
            <p className="text-sm text-gray-500 mb-4">To: <strong>{supplier.name}</strong></p>
            {(supplier.current_balance || 0) > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                <AlertCircle size={16} className="text-red-500" />
                <span className="text-sm text-red-700">Amount Payable: <strong>{formatCurrency(supplier.current_balance)}</strong></span>
              </div>
            )}
            <form onSubmit={handlePayment} className="space-y-4">
              {error && <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</div>}
              <div>
                <label>Amount *</label>
                <input type="number" required min="1" step="0.01" value={payForm.amount} onChange={e => setPayForm({ ...payForm, amount: e.target.value })} placeholder="Enter amount" />
              </div>
              <div>
                <label>Payment Date</label>
                <input type="date" value={payForm.payment_date} onChange={e => setPayForm({ ...payForm, payment_date: e.target.value })} />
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
