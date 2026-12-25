'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ArrowLeft, Download } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export default function SalesReportPage() {
  const today = new Date().toISOString().split('T')[0]
  const monthStart = today.substring(0, 7) + '-01'
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const [data, setData] = useState<any>({ sales: [], totalSales: 0, totalPaid: 0, totalOutstanding: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/reports/sales?from=${from}&to=${to}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [from, to])

  function exportCSV() {
    const header = ['Invoice', 'Date', 'Customer', 'Total', 'Paid', 'Outstanding', 'Status']
    const rows = (data.sales || []).map((s: any) => [
      s.invoice_number,
      s.sale_date,
      s.customers?.name || 'Walk-in',
      s.total_amount,
      s.paid_amount,
      s.outstanding_amount,
      s.payment_status,
    ])
    const csv = [header, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `khushi-sarees-sales-${from}-to-${to}.csv`
    a.click()
  }

  const dailyMap: Record<string, number> = {}
  ;(data.sales || []).forEach((s: any) => {
    dailyMap[s.sale_date] = (dailyMap[s.sale_date] || 0) + (s.total_amount || 0)
  })
  const chartData = Object.entries(dailyMap).sort().map(([date, amount]) => ({ date, amount }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/reports" className="p-2 rounded-lg hover:bg-stone-200/60"><ArrowLeft size={18} /></Link>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Sales Report</h1>
            <p className="text-sm text-stone-500">Revenue summary from {from} to {to}</p>
          </div>
        </div>
        <button onClick={exportCSV} className="btn-primary flex items-center gap-2 text-sm">
          <Download size={15} /> Export CSV
        </button>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label>From Date</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div><label>To Date</label><input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #6B1A1A' }}><p className="text-xs text-stone-500 uppercase">Total Sales</p><p className="text-xl font-bold mt-1">{formatCurrency(data.totalSales)}</p></div>
        <div className="stat-card" style={{ borderLeft: '4px solid #16A34A' }}><p className="text-xs text-stone-500 uppercase">Total Collected</p><p className="text-xl font-bold text-green-700 mt-1">{formatCurrency(data.totalPaid)}</p></div>
        <div className="stat-card" style={{ borderLeft: '4px solid #DC2626' }}><p className="text-xs text-stone-500 uppercase">Total Outstanding</p><p className="text-xl font-bold text-red-600 mt-1">{formatCurrency(data.totalOutstanding)}</p></div>
      </div>

      {chartData.length > 0 && (
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4" style={{ color: '#6B1A1A' }}>Daily Sales Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                <Bar dataKey="amount" fill="#6B1A1A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header text-left">
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr><td colSpan={7} className="py-8 text-center text-stone-400">Loading…</td></tr>
            ) : (data.sales || []).length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-stone-400">No sales in selected date range</td></tr>
            ) : (
              data.sales.map((s: any) => (
                <tr key={s.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-medium" style={{ color: '#6B1A1A' }}>{s.invoice_number}</td>
                  <td className="px-4 py-3 text-stone-600">{formatDate(s.sale_date)}</td>
                  <td className="px-4 py-3">{s.customers?.name || 'Walk-in'}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(s.total_amount)}</td>
                  <td className="px-4 py-3 text-right text-green-700">{formatCurrency(s.paid_amount)}</td>
                  <td className="px-4 py-3 text-right text-red-600">{formatCurrency(s.outstanding_amount)}</td>
                  <td className="px-4 py-3 text-center capitalize text-xs">{s.payment_status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
