'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Supplier } from '@/lib/types'
import { formatCurrency } from '@/lib/utils'
import { Truck, Plus, Search, Phone, MapPin, TrendingUp, Trash2 } from 'lucide-react'

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [filtered, setFiltered] = useState<Supplier[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', state: '', gstin: '', opening_balance: '' })
  const [balanceEdit, setBalanceEdit] = useState<Supplier | null>(null)
  const [newBalanceVal, setNewBalanceVal] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { fetchSuppliers() }, [])

  useEffect(() => {
    const q = search.toLowerCase()
    setFiltered(suppliers.filter(s =>
      s.name.toLowerCase().includes(q) ||
      (s.phone || '').includes(q) ||
      (s.city || '').toLowerCase().includes(q)
    ))
  }, [search, suppliers])

  async function fetchSuppliers() {
    setLoading(true)
    const res = await fetch('/api/suppliers')
    const data = await res.json()
    setSuppliers(data)
    setFiltered(data)
    setLoading(false)
  }

  async function handleDelete(s: Supplier) {
    if (!confirm(`Delete supplier "${s.name}"?`)) return
    const res = await fetch(`/api/suppliers/${s.id}`, { method: 'DELETE' })
    if (res.ok) fetchSuppliers()
  }

  async function handleBalanceSave(e: React.FormEvent) {
    e.preventDefault()
    if (!balanceEdit) return
    setSaving(true)
    const val = parseFloat(newBalanceVal) || 0
    const res = await fetch(`/api/suppliers/${balanceEdit.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opening_balance: val, current_balance: val }),
    })
    setSaving(false)
    if (res.ok) {
      setBalanceEdit(null)
      fetchSuppliers()
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const ob = parseFloat(form.opening_balance) || 0
    const res = await fetch('/api/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, opening_balance: ob, current_balance: ob }),
    })
    if (!res.ok) {
      const d = await res.json()
      setError(d.error || 'Failed to add supplier')
      setSaving(false)
      return
    }
    setShowModal(false)
    setForm({ name: '', phone: '', email: '', address: '', city: '', state: '', gstin: '', opening_balance: '' })
    fetchSuppliers()
    setSaving(false)
  }

  const totalSuppliers = suppliers.length
  const totalOutstanding = suppliers.reduce((s, sup) => s + (sup.current_balance || 0), 0)
  const withBalance = suppliers.filter(s => (s.current_balance || 0) > 0).length

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ background: '#6B1A1A' }}>
            <Truck size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Suppliers</h1>
            <p className="text-sm text-gray-500">Manage supplier accounts & balances</p>
          </div>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Supplier
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="stat-card">
          <div className="text-sm text-gray-500 mb-1">Total Suppliers</div>
          <div className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>{totalSuppliers}</div>
        </div>
        <div className="stat-card">
          <div className="text-sm text-gray-500 mb-1">Total Outstanding (Payable)</div>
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
              <th className="text-left px-4 py-3">City / State</th>
              <th className="text-right px-4 py-3">Total Purchases</th>
              <th className="text-right px-4 py-3">Outstanding (Payable)</th>
              <th className="text-center px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">No suppliers found</td></tr>
            ) : filtered.map((s, i) => (
              <tr key={s.id} className={`border-t border-gray-100 hover:bg-amber-50 transition-colors ${i % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{s.name}</div>
                  {s.gstin && <div className="text-xs text-gray-400">GST: {s.gstin}</div>}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {s.phone ? <span className="flex items-center gap-1"><Phone size={12} />{s.phone}</span> : '—'}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  {s.city ? <span className="flex items-center gap-1"><MapPin size={12} />{s.city}{s.state ? `, ${s.state}` : ''}</span> : '—'}
                </td>
                <td className="px-4 py-3 text-right text-gray-700">{formatCurrency(s.total_purchases || 0)}</td>
                <td className="px-4 py-3 text-right font-semibold">
                  {(s.current_balance || 0) > 0
                    ? <span className="text-red-600">{formatCurrency(s.current_balance)}</span>
                    : <span className="text-green-600">Nil</span>
                  }
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center gap-2">
                    <Link
                      href={`/suppliers/${s.id}`}
                      className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full font-medium"
                      style={{ background: '#FAF7F0', color: '#6B1A1A', border: '1px solid #6B1A1A' }}
                    >
                      <TrendingUp size={12} /> View
                    </Link>
                    <button
                      onClick={() => { setBalanceEdit(s); setNewBalanceVal(String(s.current_balance || 0)) }}
                      className="text-xs px-2.5 py-1 rounded-full border border-stone-300 hover:bg-stone-100 text-stone-700"
                      title="Update Old / Balance to Give"
                    >
                      Old Bal
                    </button>
                    <button onClick={() => handleDelete(s)} className="p-1.5 rounded hover:bg-red-50" title="Delete Supplier">
                      <Trash2 size={14} className="text-red-500" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Supplier Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4" style={{ color: '#6B1A1A' }}>Add New Supplier</h2>
            <form onSubmit={handleAdd} className="space-y-4">
              {error && <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</div>}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label>Name *</label>
                  <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Supplier name" />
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
                <div>
                  <label>State</label>
                  <input value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} placeholder="State" />
                </div>
                <div>
                  <label>GSTIN</label>
                  <input value={form.gstin} onChange={e => setForm({ ...form, gstin: e.target.value })} placeholder="GST number" />
                </div>
                <div className="col-span-2">
                  <label>Old / Opening Balance to Give Party (₹)</label>
                  <input type="number" step="0.01" min="0" value={form.opening_balance} onChange={e => setForm({ ...form, opening_balance: e.target.value })} placeholder="0.00 (previous unpaid balance)" />
                </div>
                <div className="col-span-2">
                  <label>Address</label>
                  <textarea rows={2} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Full address" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1" disabled={saving}>
                  {saving ? 'Saving...' : 'Add Supplier'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Old / Payable Balance Modal */}
      {balanceEdit && (
        <div className="modal-overlay" onClick={() => setBalanceEdit(null)}>
          <div className="modal-box" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-2" style={{ color: '#6B1A1A' }}>Update Balance: {balanceEdit.name}</h2>
            <p className="text-xs text-stone-500 mb-4">Set the total balance we have to give this supplier/party (including old pending balance).</p>
            <form onSubmit={handleBalanceSave} className="space-y-4">
              <div>
                <label>Balance to Give Party (₹) *</label>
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
