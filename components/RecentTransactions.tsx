'use client'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ShoppingCart, ExternalLink } from 'lucide-react'
import Link from 'next/link'

interface Sale {
  id: string
  invoice_number: string
  sale_date: string
  total_amount: number
  payment_status: string
  customers?: { name: string } | null
}

interface RecentTransactionsProps {
  sales: Sale[]
}

const statusConfig: Record<string, { label: string; bg: string; color: string }> = {
  paid: { label: 'Paid', bg: '#DCFCE7', color: '#16A34A' },
  partial: { label: 'Partial', bg: '#FEF9C3', color: '#CA8A04' },
  credit: { label: 'Credit', bg: '#FEE2E2', color: '#DC2626' },
  pending: { label: 'Pending', bg: '#FEE2E2', color: '#DC2626' },
}

export default function RecentTransactions({ sales }: RecentTransactionsProps) {
  if (!sales || sales.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-stone-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShoppingCart size={18} style={{ color: '#6B1A1A' }} />
            <h2 className="text-base font-semibold text-stone-800">Recent Sales</h2>
          </div>
          <Link href="/sales" className="text-xs font-medium hover:underline" style={{ color: '#6B1A1A' }}>
            View All →
          </Link>
        </div>
        <div className="flex flex-col items-center justify-center py-10 text-stone-400">
          <ShoppingCart size={36} className="mb-3 opacity-30" />
          <p className="text-sm">No sales yet today</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <ShoppingCart size={18} style={{ color: '#6B1A1A' }} />
          <h2 className="text-base font-semibold text-stone-800">Recent Sales</h2>
          <span
            className="ml-1 text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: '#FAF0E6', color: '#6B1A1A' }}
          >
            {sales.length}
          </span>
        </div>
        <Link href="/sales" className="text-xs font-medium hover:underline flex items-center gap-1" style={{ color: '#6B1A1A' }}>
          View All <ExternalLink size={11} />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-stone-50 text-left">
              <th className="px-4 py-2.5 text-xs font-semibold text-stone-500 uppercase tracking-wide">Invoice</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-stone-500 uppercase tracking-wide">Customer</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-stone-500 uppercase tracking-wide hidden sm:table-cell">Date</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-stone-500 uppercase tracking-wide text-right">Amount</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-stone-500 uppercase tracking-wide text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {sales.map((sale) => {
              const status = statusConfig[sale.payment_status] ?? statusConfig.pending
              return (
                <tr key={sale.id} className="hover:bg-stone-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${sale.id}`}
                      className="text-sm font-medium hover:underline"
                      style={{ color: '#6B1A1A' }}
                    >
                      {sale.invoice_number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-sm text-stone-700">
                      {sale.customers?.name ?? 'Walk-in Customer'}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <span className="text-sm text-stone-500">{formatDate(sale.sale_date)}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="text-sm font-semibold text-stone-800">
                      {formatCurrency(sale.total_amount)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ background: status.bg, color: status.color }}
                    >
                      {status.label}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
