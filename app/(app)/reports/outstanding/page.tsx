'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatCurrency } from '@/lib/utils'
import { ArrowLeft } from 'lucide-react'

export default function OutstandingReportPage() {
  const [data, setData] = useState<any>({ customers: [], suppliers: [], totalCustomer: 0, totalSupplier: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/reports/outstanding')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/reports" className="p-2 rounded-lg hover:bg-stone-200/60"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Outstanding Balances Report</h1>
          <p className="text-sm text-stone-500">Customer receivables and supplier payables</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #EA580C' }}>
          <p className="text-xs text-stone-500 uppercase">Total Customer Receivable</p>
          <p className="text-xl font-bold text-orange-600 mt-1">{formatCurrency(data.totalCustomer)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #DC2626' }}>
          <p className="text-xs text-stone-500 uppercase">Total Supplier Payable</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(data.totalSupplier)}</p>
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-stone-400">Loading outstanding report…</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b font-semibold" style={{ color: '#6B1A1A' }}>
              Customer Receivables ({data.customers.length})
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header text-left">
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Phone</th>
                  <th className="px-4 py-2.5 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.customers.length === 0 ? (
                  <tr><td colSpan={3} className="py-6 text-center text-stone-400">No pending customer dues</td></tr>
                ) : (
                  data.customers.map((c: any) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-medium"><Link href={`/customers/${c.id}`} className="hover:underline" style={{ color: '#6B1A1A' }}>{c.name}</Link></td>
                      <td className="px-4 py-2.5 text-stone-500">{c.phone || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-orange-600">{formatCurrency(c.current_balance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b font-semibold" style={{ color: '#6B1A1A' }}>
              Supplier Payables ({data.suppliers.length})
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header text-left">
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">Phone</th>
                  <th className="px-4 py-2.5 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.suppliers.length === 0 ? (
                  <tr><td colSpan={3} className="py-6 text-center text-stone-400">No pending supplier dues</td></tr>
                ) : (
                  data.suppliers.map((s: any) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-medium"><Link href={`/suppliers/${s.id}`} className="hover:underline" style={{ color: '#6B1A1A' }}>{s.name}</Link></td>
                      <td className="px-4 py-2.5 text-stone-500">{s.phone || '—'}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-red-600">{formatCurrency(s.current_balance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
