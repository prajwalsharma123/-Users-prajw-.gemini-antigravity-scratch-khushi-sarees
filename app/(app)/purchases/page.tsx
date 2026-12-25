'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Purchase } from '@/lib/types'
import { ShoppingBag, TrendingUp, AlertCircle, Eye, Plus, Filter, Trash2 } from 'lucide-react'

function fmt(n: number) {
  return '₹' + (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const STATUS_BADGE: Record<string, string> = {
  paid: 'badge-paid',
  partial: 'badge-partial',
  credit: 'badge-credit',
  pending: 'badge-pending',
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  async function loadPurchases() {
    setLoading(true)
    const data = await fetch('/api/purchases').then(r => r.json()).catch(() => [])
    setPurchases(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { loadPurchases() }, [])

  async function handleDelete(id: string, bill?: string) {
    if (!confirm(`Delete purchase ${bill || ''}? This will reverse added stock and supplier balance.`)) return
    const res = await fetch(`/api/purchases/${id}`, { method: 'DELETE' })
    if (res.ok) loadPurchases()
  }

  const filtered = purchases.filter(p => {
    const matchSearch = !search ||
      (p.bill_number || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.suppliers?.name || '').toLowerCase().includes(search.toLowerCase())
    const matchStatus = !statusFilter || p.payment_status === statusFilter
    const matchFrom = !dateFrom || p.purchase_date >= dateFrom
    const matchTo = !dateTo || p.purchase_date <= dateTo
    return matchSearch && matchStatus && matchFrom && matchTo
  })

  // Summary stats for current month
  const now = new Date()
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthPurchases = purchases.filter(p => p.purchase_date?.startsWith(monthStr))
  const totalMonth = monthPurchases.reduce((s, p) => s + (p.total_amount || 0), 0)
  const totalOutstanding = purchases.reduce((s, p) => s + (p.outstanding_amount || 0), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Purchases</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage supplier purchases and stock inward</p>
        </div>
        <Link href="/purchases/new">
          <button className="btn-primary flex items-center gap-2">
            <Plus size={16} /> New Purchase
          </button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ background: '#FEF3C7' }}>
            <ShoppingBag size={22} style={{ color: '#92400E' }} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Total Purchases (This Month)</p>
            <p className="text-xl font-bold" style={{ color: '#6B1A1A' }}>{fmt(totalMonth)}</p>
            <p className="text-xs text-gray-400">{monthPurchases.length} bills</p>
          </div>
        </div>
        <div className="stat-card flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ background: '#FEE2E2' }}>
            <AlertCircle size={22} style={{ color: '#991B1B' }} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Outstanding to Suppliers</p>
            <p className="text-xl font-bold" style={{ color: '#991B1B' }}>{fmt(totalOutstanding)}</p>
            <p className="text-xs text-gray-400">Pending payments</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-[180px]">
            <label>Search Bill / Supplier</label>
            <input
              placeholder="Bill number or supplier name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="min-w-[140px]">
            <label>Status</label>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="credit">Credit</option>
            </select>
          </div>
          <div className="min-w-[140px]">
            <label>From Date</label>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div className="min-w-[140px]">
            <label>To Date</label>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
          {(search || statusFilter || dateFrom || dateTo) && (
            <button
              className="btn-secondary text-sm py-2"
              onClick={() => { setSearch(''); setStatusFilter(''); setDateFrom(''); setDateTo('') }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">Bill #</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Supplier</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Outstanding</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400">Loading purchases...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400">No purchases found</td></tr>
              ) : (
                filtered.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium" style={{ color: '#6B1A1A' }}>
                      {p.bill_number || <span className="text-gray-400 italic">—</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{fmtDate(p.purchase_date)}</td>
                    <td className="px-4 py-3">
                      {p.suppliers?.name || <span className="text-gray-400 italic">Walk-in</span>}
                      {p.suppliers?.phone && (
                        <div className="text-xs text-gray-400">{p.suppliers.phone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{fmt(p.total_amount)}</td>
                    <td className="px-4 py-3 text-right text-green-700">{fmt(p.paid_amount)}</td>
                    <td className="px-4 py-3 text-right text-red-600 font-medium">{fmt(p.outstanding_amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_BADGE[p.payment_status] || 'badge-pending'}`}>
                        {p.payment_status.charAt(0).toUpperCase() + p.payment_status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Link href={`/purchases/${p.id}`}>
                          <button className="p-1.5 rounded hover:bg-gray-100" title="View">
                            <Eye size={15} className="text-gray-500" />
                          </button>
                        </Link>
                        <button onClick={() => handleDelete(p.id, p.bill_number)} className="p-1.5 rounded hover:bg-red-50" title="Delete Purchase">
                          <Trash2 size={15} className="text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-3 border-t text-xs text-gray-500 flex justify-between items-center">
            <span>{filtered.length} purchase{filtered.length !== 1 ? 's' : ''}</span>
            <span>Total: <strong className="text-gray-800">{fmt(filtered.reduce((s, p) => s + (p.total_amount || 0), 0))}</strong></span>
          </div>
        )}
      </div>
    </div>
  )
}
