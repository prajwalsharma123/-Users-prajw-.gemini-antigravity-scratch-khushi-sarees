'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import StatCard from '@/components/StatCard'
import RecentTransactions from '@/components/RecentTransactions'
import LowStockAlert from '@/components/LowStockAlert'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  IndianRupee, TrendingUp, Wallet, Landmark,
  Users, Truck, Package, Receipt, Plus, ShoppingCart, QrCode, Calendar
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'

interface DayWiseRow {
  date: string
  salesCount: number
  salesTotal: number
  collectedTotal: number
  purchasesTotal: number
  expensesTotal: number
  netCashflow: number
}

interface DashboardData {
  todaySales: number
  todayCollected: number
  monthlySales: number
  monthlyPurchases: number
  dailyExpenses: number
  cashBalance?: number
  bankAndUpiBalance?: number
  customerOutstanding: number
  supplierOutstanding: number
  totalInventoryValue: number
  totalInventoryQty: number
  totalCustomers: number
  totalSuppliers: number
  recentSales: any[]
  lowStock: any[]
  dayWiseData: DayWiseRow[]
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [days, setDays] = useState(14)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/dashboard?days=${days}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [days])

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  })

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-stone-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-xl border border-stone-100 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  const s = data || {
    todaySales: 0, todayCollected: 0, monthlySales: 0, monthlyPurchases: 0, dailyExpenses: 0,
    customerOutstanding: 0, supplierOutstanding: 0, totalInventoryValue: 0,
    totalInventoryQty: 0, totalCustomers: 0, totalSuppliers: 0,
    recentSales: [], lowStock: [], dayWiseData: []
  }

  const netEstimated = s.monthlySales - s.dailyExpenses
  const dayWiseNewestFirst = [...(s.dayWiseData || [])].reverse()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="KHUSHI SAREES" className="w-12 h-12 rounded-xl object-contain bg-white p-1 border border-stone-200 shadow-sm" />
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>
              Namaste, KHUSHI SAREES
            </h1>
            <p className="text-sm text-stone-500 mt-0.5">{todayFormatted}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <Link href="/sales/new" className="btn-primary flex items-center gap-1.5 text-sm">
            <Plus size={15} /> Barcode Billing / Sale
          </Link>
          <Link href="/barcodes" className="btn-secondary flex items-center gap-1.5 text-sm">
            <QrCode size={15} /> Print Barcodes
          </Link>
          <Link href="/purchases/new" className="btn-secondary flex items-center gap-1.5 text-sm">
            <Plus size={15} /> New Purchase
          </Link>
          <Link href="/expenses" className="btn-secondary flex items-center gap-1.5 text-sm">
            <Receipt size={15} /> Add Expense
          </Link>
          <Link href="/payments" className="btn-secondary flex items-center gap-1.5 text-sm">
            <Wallet size={15} /> Record Payment
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Today's Sales"
          value={formatCurrency(s.todaySales)}
          icon={ShoppingCart}
          borderColor="#16A34A"
          iconBg="#DCFCE7"
          iconColor="#16A34A"
          subLabel="Collected"
          subValue={formatCurrency(s.todayCollected)}
        />
        <StatCard
          label="Monthly Sales"
          value={formatCurrency(s.monthlySales)}
          icon={TrendingUp}
          borderColor="#2563EB"
          iconBg="#DBEAFE"
          iconColor="#2563EB"
          subLabel="Monthly Purchases"
          subValue={formatCurrency(s.monthlyPurchases || 0)}
        />
        <StatCard
          label="Daily Expenses"
          value={formatCurrency(s.dailyExpenses)}
          icon={Receipt}
          borderColor="#D97706"
          iconBg="#FEF3C7"
          iconColor="#D97706"
        />
        <StatCard
          label="Customer Outstanding"
          value={formatCurrency(s.customerOutstanding)}
          icon={Users}
          borderColor="#EA580C"
          iconBg="#FFEDD5"
          iconColor="#EA580C"
          subLabel="Customers"
          subValue={String(s.totalCustomers)}
        />
        <StatCard
          label="Supplier Outstanding"
          value={formatCurrency(s.supplierOutstanding)}
          icon={Truck}
          borderColor="#DC2626"
          iconBg="#FEE2E2"
          iconColor="#DC2626"
          subLabel="Suppliers"
          subValue={String(s.totalSuppliers)}
        />
        <StatCard
          label="Inventory Valuation"
          value={formatCurrency(s.totalInventoryValue)}
          icon={Package}
          borderColor="#0D9488"
          iconBg="#CCFBF1"
          iconColor="#0D9488"
          subLabel="Total Units"
          subValue={`${s.totalInventoryQty} pcs`}
        />
        <StatCard
          label="Monthly Net (Sales - Today Exp)"
          value={formatCurrency(netEstimated)}
          icon={IndianRupee}
          borderColor="#6B1A1A"
          iconBg="#FAF0E6"
          iconColor="#6B1A1A"
        />
        <StatCard
          label="Cash in Shop"
          value={formatCurrency(s.cashBalance || 0)}
          icon={Wallet}
          borderColor="#16A34A"
          iconBg="#DCFCE7"
          iconColor="#16A34A"
          subLabel="Bank + UPI"
          subValue={formatCurrency(s.bankAndUpiBalance || 0)}
        />
        <StatCard
          label="Bank + UPI Balance"
          value={formatCurrency(s.bankAndUpiBalance || 0)}
          icon={Landmark}
          borderColor="#4F46E5"
          iconBg="#E0E7FF"
          iconColor="#4F46E5"
          subLabel="Combined"
          subValue={formatCurrency((s.cashBalance || 0) + (s.bankAndUpiBalance || 0))}
        />
      </div>

      {/* Day-Wise Chart & Breakdown */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} style={{ color: '#6B1A1A' }} />
            <h2 className="text-base font-semibold text-stone-800">Day-Wise Sales, Purchases &amp; Expenses</h2>
          </div>
          <div className="flex gap-2">
            {[7, 14, 30].map(d => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded text-xs font-medium ${days === d ? 'btn-primary' : 'btn-secondary'}`}
              >
                Last {d} Days
              </button>
            ))}
          </div>
        </div>

        {s.dayWiseData && s.dayWiseData.length > 0 && (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.dayWiseData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                <Legend />
                <Bar dataKey="salesTotal" name="Sales" fill="#16A34A" radius={[3, 3, 0, 0]} />
                <Bar dataKey="purchasesTotal" name="Purchases" fill="#2563EB" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expensesTotal" name="Expenses" fill="#DC2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="overflow-x-auto border-t pt-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2 text-center">Bills</th>
                <th className="px-3 py-2 text-right">Sales</th>
                <th className="px-3 py-2 text-right">Collected</th>
                <th className="px-3 py-2 text-right">Purchases</th>
                <th className="px-3 py-2 text-right">Expenses</th>
                <th className="px-3 py-2 text-right">Net Day Flow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {dayWiseNewestFirst.map(row => (
                <tr key={row.date} className="hover:bg-stone-50/70">
                  <td className="px-3 py-2 font-medium text-stone-700">{formatDate(row.date)}</td>
                  <td className="px-3 py-2 text-center text-stone-500">{row.salesCount}</td>
                  <td className="px-3 py-2 text-right font-semibold text-green-700">{formatCurrency(row.salesTotal)}</td>
                  <td className="px-3 py-2 text-right text-stone-600">{formatCurrency(row.collectedTotal)}</td>
                  <td className="px-3 py-2 text-right text-blue-700">{formatCurrency(row.purchasesTotal)}</td>
                  <td className="px-3 py-2 text-right text-red-600">{formatCurrency(row.expensesTotal)}</td>
                  <td className={`px-3 py-2 text-right font-bold ${row.netCashflow >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                    {formatCurrency(row.netCashflow)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentTransactions sales={s.recentSales} />
        <LowStockAlert products={s.lowStock} />
      </div>
    </div>
  )
}
