'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Customer } from '@/lib/types'
import { formatCurrency } from '@/lib/utils'
import { Users, Plus, Search, Phone, MapPin, TrendingUp, Trash2 } from 'lucide-react'

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [filtered, setFiltered] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', gstin: '', opening_balance: '' })
  const [balanceEdit, setBalanceEdit] = useState<Customer | null>(null)
  const [newBalanceVal, setNewBalanceVal] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchCustomers()
  }, [])

  useEffect(() => {
    const q = search.toLowerCase()
    setFiltered(customers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone || '').includes(q) ||
      (c.city || '').toLowerCase().includes(q)
    ))
  }, [search, customers])

  async function fetchCustomers() {
    setLoading(true)
    const res = await fetch('/api/customers')
    const data = await res.json()
    setCustomers(data)
    setFiltered(data)
    setLoading(false)
  }

  async function handleDelete(c: Customer) {
    if (!confirm(`Delete customer "${c.name}"?`)) return
    const res = await fetch(`/api/customers/${c.id}`, { method: 'DELETE' })
    if (res.ok) fetchCustomers()
  }

  async function handleBalanceSave(e: React.FormEvent) {
    e.preventDefault()
    if (!balanceEdit) return
    setSaving(true)
    const val = parseFloat(newBalanceVal) || 0
    const res = await fetch(`/api/customers/${balanceEdit.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opening_balance: val, current_balance: val }),
    })
    setSaving(false)
    if (res.ok) {
      setBalanceEdit(null)
      fetchCustomers()
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const ob = parseFloat(form.opening_balance) || 0
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, opening_balance: ob, current_balance: ob }),
    })
    if (!res.ok) {
      const d = await res.json()
      setError(d.error || 'Failed to add customer')
      setSaving(false)
      return
    }
    setShowModal(false)
    setForm({ name: '', phone: '', email: '', address: '', city: '', gstin: '', opening_balance: '' })
    fetchCustomers()
    setSaving(false)
  }

  const totalCustomers = customers.length
  const totalOutstanding = customers.reduce((s, c) => s + (c.current_balance || 0), 0)
  const withBalance = customers.filter(c => (c.current_balance || 0) > 0).length

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: '#6B1A1A' }}>
            <Users size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Customers</h1>
            <p className="text-sm text-gray-500">Manage customer accounts & balances</p>
          </div>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Customer
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="stat-card">
          <div className="text-sm text-gray-500 mb-1">Total Customers</div>
          <div className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>{totalCustomers}</div>
        </div>
        <div className="stat-card">
          <div className="text-sm text-gray-500 mb-1">Total Outstanding</div>
          <div className="text-2xl font-bold text-red-600">{formatCurrency(totalOutstanding)}</div>
        </div>
        <div className="stat-card">
          <div className="text-sm text-gray-500 mb-1">With Pending Balance</div>
          <div className="text-2xl font-bold text-orange-500">{withBalance}</div>
        </div>
      </div>

      {/* Search */}
      <div className="card p-4 mb-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, phone, or city..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header">
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Phone</th>
              <th className="text-left px-4 py-3">City</th>
              <th className="text-right px-4 py-3">Total Purchases</th>
              <th className="text-right px-4 py-3">Outstanding</th>
              <th className="text-center px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">No customers found</td></tr>
            ) : filtered.map((c, i) => (
              <tr key={c.id} className={`border-t border-gray-100 hover:bg-amber-50 transition-colors ${i % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{c.name}</div>
                  {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {c.phone ? <span className="flex items-center gap-1"><Phone size={12} />{c.phone}</span> : '—'}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {c.city ? <span className="flex items-center gap-1"><MapPin size={12} />{c.city}</span> : '—'}
                </td>
                <td className="px-4 py-3 text-right text-gray-700">{formatCurrency(c.total_purchases || 0)}</td>
                <td className="px-4 py-3 text-right font-semibold">
                  {(c.current_balance || 0) > 0
                    ? <span className="text-red-600">{formatCurrency(c.current_balance)}</span>
                    : <span className="text-green-600">Nil</span>
                  }
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center gap-2">
                    <Link
                      href={`/customers/${c.id}`}
                      className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full font-medium"
                      style={{ background: '#FAF7F0', color: '#6B1A1A', border: '1px solid #6B1A1A' }}
                    >
                      <TrendingUp size={12} /> View
                    </Link>
                    <button
                      onClick={() => { setBalanceEdit(c); setNewBalanceVal(String(c.current_balance || 0)) }}
                      className="text-xs px-2.5 py-1 rounded-full border border-stone-300 hover:bg-stone-100 text-stone-700"
                      title="Update Old / Receivable Balance"
                    >
                      Old Bal
                    </button>
                    <button onClick={() => handleDelete(c)} className="p-1.5 rounded hover:bg-red-50" title="Delete Customer">
                      <Trash2 size={14} className="text-red-500" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Customer Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4" style={{ color: '#6B1A1A' }}>Add New Customer</h2>
            <form onSubmit={handleAdd} className="space-y-4">
              {error && <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</div>}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label>Name *</label>
                  <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Customer name" />
                </div>
                <div>
                  <label>Phone</label>
                  <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Mobile number" />
                </div>
                <div>
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="Email address" />
                </div>
                <div>
                  <label>City</label>
                  <input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="City" />
                </div>
                <div className="col-span-2">
                  <label>Address</label>
                  <textarea rows={2} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Full address" />
                </div>
                <div>
                  <label>GSTIN</label>
                  <input value={form.gstin} onChange={e => setForm({ ...form, gstin: e.target.value })} placeholder="GST number (optional)" />
                </div>
                <div>
                  <label>Old / Opening Balance (₹)</label>
                  <input type="number" step="0.01" min="0" value={form.opening_balance} onChange={e => setForm({ ...form, opening_balance: e.target.value })} placeholder="0.00 (old due)" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1" disabled={saving}>
                  {saving ? 'Saving...' : 'Add Customer'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Old / Receivable Balance Modal */}
      {balanceEdit && (
        <div className="modal-overlay" onClick={() => setBalanceEdit(null)}>
          <div className="modal-box" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-2" style={{ color: '#6B1A1A' }}>Update Balance: {balanceEdit.name}</h2>
            <p className="text-xs text-stone-500 mb-4">Set the total outstanding balance for this customer (including old pending balance).</p>
            <form onSubmit={handleBalanceSave} className="space-y-4">
              <div>
                <label>Outstanding Balance (₹) *</label>
                <input type="number" step="0.01" min="0" required value={newBalanceVal} onChange={e => setNewBalanceVal(e.target.value)} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setBalanceEdit(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Update Balance'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
