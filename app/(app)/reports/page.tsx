'use client'
import Link from 'next/link'
import { BarChart3, TrendingUp, Users, Package, Receipt, BookOpen, ArrowRight } from 'lucide-react'

const reports = [
  {
    title: 'Sales Report',
    desc: 'Daily, monthly & date-range sales breakdown with CSV export.',
    href: '/reports/sales',
    icon: BarChart3,
    color: '#16A34A',
  },
  {
    title: 'Profit & Loss Statement',
    desc: 'Revenue, cost of purchases, operating expenses & net profit.',
    href: '/reports/profit-loss',
    icon: TrendingUp,
    color: '#6B1A1A',
  },
  {
    title: 'Customer & Supplier Outstanding',
    desc: 'Receivables from customers and payables to suppliers.',
    href: '/reports/outstanding',
    icon: Users,
    color: '#EA580C',
  },
  {
    title: 'Stock Valuation & Inventory',
    desc: 'Current saree stock quantities, cost value, and low stock alerts.',
    href: '/inventory',
    icon: Package,
    color: '#0D9488',
  },
  {
    title: 'Expense Report',
    desc: 'Category-wise shop expenses and monthly cost charts.',
    href: '/expenses',
    icon: Receipt,
    color: '#D97706',
  },
  {
    title: 'Trial Balance & Day Book',
    desc: 'Double-entry ledger accounts, cash book & trial balance.',
    href: '/accounting',
    icon: BookOpen,
    color: '#4F46E5',
  },
]

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Business Reports</h1>
        <p className="text-sm text-stone-500 mt-0.5">Financial statements, sales analytics, and outstanding summaries</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {reports.map(r => {
          const Icon = r.icon
          return (
            <div key={r.title} className="card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: '#FAF7F0' }}>
                  <Icon size={22} style={{ color: r.color }} />
                </div>
                <h2 className="font-semibold text-base text-stone-800">{r.title}</h2>
                <p className="text-sm text-stone-500">{r.desc}</p>
              </div>
              <Link href={r.href} className="btn-secondary flex items-center justify-center gap-2 text-sm">
                Generate Report <ArrowRight size={14} />
              </Link>
            </div>
          )
        })}
      </div>
    </div>
  )
}
