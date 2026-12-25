'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatCurrency } from '@/lib/utils'
import { ArrowLeft } from 'lucide-react'

export default function ProfitLossPage() {
  const today = new Date().toISOString().split('T')[0]
  const monthStart = today.substring(0, 7) + '-01'
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const [pl, setPl] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/reports/profit-loss?from=${from}&to=${to}`)
      .then(r => r.json())
      .then(d => { setPl(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [from, to])

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <Link href="/reports" className="p-2 rounded-lg hover:bg-stone-200/60"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Profit & Loss Statement</h1>
          <p className="text-sm text-stone-500">Income, purchases, expenses & net profit</p>
        </div>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label>From Date</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div><label>To Date</label><input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      </div>

      {loading || !pl ? (
        <div className="card p-8 text-center text-stone-400">Calculating Profit & Loss…</div>
      ) : (
        <div className="card p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: '#6B1A1A' }}>Income & Direct Costs</h2>
            <div className="divide-y divide-stone-100 text-sm">
              <div className="py-2.5 flex justify-between">
                <span>Sales Revenue</span>
                <span className="font-semibold text-green-700">{formatCurrency(pl.totalSales)}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span>Less: Purchases</span>
                <span className="font-semibold text-red-600">-{formatCurrency(pl.totalPurchases)}</span>
              </div>
              <div className="py-3 flex justify-between font-bold text-base bg-stone-50 px-2 rounded">
                <span>Gross Profit</span>
                <span className={pl.grossProfit >= 0 ? 'text-green-700' : 'text-red-600'}>{formatCurrency(pl.grossProfit)}</span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: '#6B1A1A' }}>Operating Expenses</h2>
            <div className="divide-y divide-stone-100 text-sm">
              {Object.entries(pl.expensesByCategory || {}).length === 0 ? (
                <p className="py-3 text-stone-400">No expenses in this period</p>
              ) : (
                Object.entries(pl.expensesByCategory).map(([cat, amt]) => (
                  <div key={cat} className="py-2.5 flex justify-between">
                    <span>{cat}</span>
                    <span className="text-red-600">{formatCurrency(amt as number)}</span>
                  </div>
                ))
              )}
              <div className="py-2.5 flex justify-between font-semibold">
                <span>Total Operating Expenses</span>
                <span className="text-red-600">-{formatCurrency(pl.totalExpenses)}</span>
              </div>
            </div>
          </div>

          <div className={`p-4 rounded-xl flex justify-between items-center font-bold text-lg ${pl.netProfit >= 0 ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            <span>Net Profit / (Loss)</span>
            <span>{formatCurrency(pl.netProfit)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
