'use client'
import { useEffect, useState } from 'react'
import { Expense } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Plus, Receipt, X, Trash2 } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    category_id: '',
    amount: '',
    payment_method: 'cash',
    description: '',
  })
  const [saving, setSaving] = useState(false)

  async function loadExpenses() {
    setLoading(true)
    const params = new URLSearchParams()
    if (from) params.append('from', from)
    if (to) params.append('to', to)
    const res = await fetch(`/api/expenses?${params}`)
    const data = await res.json()
    setExpenses(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => {
    fetch('/api/expense-categories').then(r => r.json()).then(d => {
      const list = Array.isArray(d) ? d : []
      setCategories(list)
      if (list[0]) setForm(f => ({ ...f, category_id: list[0].id }))
    })
  }, [])

  useEffect(() => { loadExpenses() }, [from, to])

  async function handleDelete(id: string) {
    if (!confirm('Delete this expense entry?')) return
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' })
    if (res.ok) loadExpenses()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        category_id: form.category_id || null,
        amount: parseFloat(form.amount) || 0,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowModal(false)
      setForm(f => ({ ...f, amount: '', description: '' }))
      loadExpenses()
    }
  }

  const today = new Date().toISOString().split('T')[0]
  const monthPrefix = today.substring(0, 7)
  const todayExp = expenses.filter(e => e.expense_date === today).reduce((s, e) => s + (e.amount || 0), 0)
  const monthlyExp = expenses.filter(e => e.expense_date.startsWith(monthPrefix)).reduce((s, e) => s + (e.amount || 0), 0)

  const chartMap: Record<string, number> = {}
  expenses.forEach(e => {
    const name = e.expense_categories?.name || 'Other'
    chartMap[name] = (chartMap[name] || 0) + (e.amount || 0)
  })
  const chartData = Object.entries(chartMap).map(([name, amount]) => ({ name, amount }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Expenses</h1>
          <p className="text-sm text-stone-500 mt-0.5">Track rent, electricity, salaries, packaging & daily shop costs</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2 w-fit">
          <Plus size={16} /> Add Expense
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #D97706' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Today&apos;s Expenses</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{formatCurrency(todayExp)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #6B1A1A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">This Month</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{formatCurrency(monthlyExp)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #2563EB' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Records Shown</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{expenses.length}</p>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4" style={{ color: '#6B1A1A' }}>Expenses by Category</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: any) => formatCurrency(Number(v))} />
                <Bar dataKey="amount" fill="#6B1A1A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label>From Date</label>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
        </div>
        <div>
          <label>To Date</label>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-stone-400">Loading expenses…</td></tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    <Receipt size={32} className="mx-auto mb-2 opacity-30" />
                    No expenses recorded
                  </td>
                </tr>
              ) : (
                expenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 text-stone-600">{formatDate(exp.expense_date)}</td>
                    <td className="px-4 py-3 font-medium" style={{ color: '#6B1A1A' }}>{exp.expense_categories?.name || 'Miscellaneous'}</td>
                    <td className="px-4 py-3 text-stone-600">{exp.description || '—'}</td>
                    <td className="px-4 py-3 uppercase text-xs text-stone-500">{exp.payment_method}</td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">{formatCurrency(exp.amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => handleDelete(exp.id)} className="p-1.5 rounded hover:bg-red-50" title="Delete Expense">
                        <Trash2 size={14} className="text-red-500" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Add Expense</h2>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label>Date *</label>
                <input type="date" required value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} />
              </div>
              <div>
                <label>Category *</label>
                <select required value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label>Amount (₹) *</label>
                <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <label>Payment Method *</label>
                <select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
              <div>
                <label>Description</label>
                <textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Expense'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
