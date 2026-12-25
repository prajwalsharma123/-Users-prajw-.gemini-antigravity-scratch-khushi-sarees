'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Sale } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Plus, Search, Eye, Trash2, ShoppingCart } from 'lucide-react'

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')

  async function loadSales() {
    setLoading(true)
    const params = new URLSearchParams()
    if (from) params.append('from', from)
    if (to) params.append('to', to)
    if (status) params.append('status', status)
    const res = await fetch(`/api/sales?${params}`)
    const data = await res.json()
    setSales(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => { loadSales() }, [from, to, status])

  async function handleDelete(id: string, inv: string) {
    if (!confirm(`Cancel & reverse sale ${inv}? This will restore stock and reverse customer balance.`)) return
    const res = await fetch(`/api/sales/${id}`, { method: 'DELETE' })
    if (res.ok) loadSales()
  }

  const filtered = sales.filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      s.invoice_number.toLowerCase().includes(q) ||
      (s.customers?.name || 'walk-in').toLowerCase().includes(q)
    )
  })

  const today = new Date().toISOString().split('T')[0]
  const todayTotal = sales.filter(s => s.sale_date === today).reduce((sum, s) => sum + (s.total_amount || 0), 0)
  const totalAmount = filtered.reduce((sum, s) => sum + (s.total_amount || 0), 0)
  const totalOutstanding = filtered.reduce((sum, s) => sum + (s.outstanding_amount || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Sales Invoices</h1>
          <p className="text-sm text-stone-500 mt-0.5">Manage retail bills, credit sales, and receipts</p>
        </div>
        <Link href="/sales/new" className="btn-primary flex items-center gap-2 w-fit">
          <Plus size={16} /> New Sale
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #16A34A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Today&apos;s Sales</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{formatCurrency(todayTotal)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #6B1A1A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Filtered Total ({filtered.length})</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{formatCurrency(totalAmount)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #DC2626' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Outstanding Receivable</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(totalOutstanding)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-3 text-gray-400" />
          <input
            style={{ paddingLeft: '2.25rem' }}
            placeholder="Search invoice or customer…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <input type="date" value={from} onChange={e => setFrom(e.target.value)} title="From Date" />
        <input type="date" value={to} onChange={e => setTo(e.target.value)} title="To Date" />
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="credit">Credit</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-stone-400">Loading sales…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-stone-400">
                    <ShoppingCart size={32} className="mx-auto mb-2 opacity-30" />
                    No sales records found
                  </td>
                </tr>
              ) : (
                filtered.map(sale => (
                  <tr key={sale.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-medium" style={{ color: '#6B1A1A' }}>
                      <Link href={`/sales/${sale.id}`} className="hover:underline">{sale.invoice_number}</Link>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{formatDate(sale.sale_date)}</td>
                    <td className="px-4 py-3">{sale.customers?.name || 'Walk-in Customer'}</td>
                    <td className="px-4 py-3 uppercase text-xs text-stone-500">{sale.payment_method}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(sale.total_amount)}</td>
                    <td className="px-4 py-3 text-right text-green-700">{formatCurrency(sale.paid_amount)}</td>
                    <td className="px-4 py-3 text-right text-red-600">{formatCurrency(sale.outstanding_amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize badge-${sale.payment_status}`}>
                        {sale.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Link href={`/sales/${sale.id}`} className="p-1.5 rounded hover:bg-stone-100" title="View & Print">
                          <Eye size={15} className="text-stone-600" />
                        </Link>
                        <button onClick={() => handleDelete(sale.id, sale.invoice_number)} className="p-1.5 rounded hover:bg-red-50" title="Cancel / Reverse">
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
      </div>
    </div>
  )
}
