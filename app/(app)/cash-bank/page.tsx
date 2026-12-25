'use client'
import { useEffect, useState } from 'react'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  Landmark, Wallet, Smartphone, ArrowLeftRight, Plus, Trash2, Edit2,
  CheckCircle2, AlertTriangle, X, Building2
} from 'lucide-react'

export default function CashBankPage() {
  const [data, setData] = useState<any>(null)
  const [filterDate, setFilterDate] = useState('')
  const [loading, setLoading] = useState(true)

  // Physical Tally / Balance Correction inputs
  const [countedCash, setCountedCash] = useState('')
  const [actualBank, setActualBank] = useState('')

  // Modals (Add & Edit)
  const [showBankModal, setShowBankModal] = useState(false)
  const [editingBankId, setEditingBankId] = useState<string | null>(null)
  const [showEntryModal, setShowEntryModal] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)

  const [bankForm, setBankForm] = useState({
    bank_name: '',
    account_holder: 'KHUSHI SAREES',
    account_number: '',
    ifsc: '',
    upi_id: '',
    opening_balance: '',
    is_default: true,
  })
  const [entryForm, setEntryForm] = useState({
    entry_date: new Date().toISOString().split('T')[0],
    entry_type: 'deposit_to_bank' as 'cash_opening' | 'deposit_to_bank' | 'withdraw_from_bank' | 'adjustment',
    bank_account_id: '',
    amount: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)

  async function loadData() {
    setLoading(true)
    const qs = filterDate ? `?date=${filterDate}` : ''
    const res = await fetch(`/api/cash-bank${qs}`)
    const d = await res.json()
    setData(d)
    if (d?.banks?.[0] && !entryForm.bank_account_id) {
      setEntryForm(f => ({ ...f, bank_account_id: d.banks[0].id }))
    }
    setLoading(false)
  }

  useEffect(() => { loadData() }, [filterDate])

  function openAddBank() {
    setEditingBankId(null)
    setBankForm({
      bank_name: '', account_holder: 'KHUSHI SAREES', account_number: '',
      ifsc: '', upi_id: '', opening_balance: '', is_default: true,
    })
    setShowBankModal(true)
  }

  function openEditBank(b: any) {
    setEditingBankId(b.id)
    setBankForm({
      bank_name: b.bank_name || '',
      account_holder: b.account_holder || 'KHUSHI SAREES',
      account_number: b.account_number || '',
      ifsc: b.ifsc || '',
      upi_id: b.upi_id || '',
      opening_balance: String(b.opening_balance ?? 0),
      is_default: Boolean(b.is_default),
    })
    setShowBankModal(true)
  }

  async function handleSaveBank(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const url = editingBankId ? `/api/bank-accounts/${editingBankId}` : '/api/bank-accounts'
    const method = editingBankId ? 'PUT' : 'POST'
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...bankForm,
        opening_balance: parseFloat(bankForm.opening_balance) || 0,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowBankModal(false)
      setEditingBankId(null)
      loadData()
    }
  }

  async function handleDeleteBank(id: string, name: string) {
    if (!confirm(`Delete bank account "${name}"?`)) return
    const res = await fetch(`/api/bank-accounts/${id}`, { method: 'DELETE' })
    if (res.ok) loadData()
  }

  function openAddEntry(defaultType: 'cash_opening' | 'deposit_to_bank' | 'withdraw_from_bank' | 'adjustment' = 'deposit_to_bank') {
    setEditingEntryId(null)
    setEntryForm({
      entry_date: new Date().toISOString().split('T')[0],
      entry_type: defaultType,
      bank_account_id: data?.banks?.[0]?.id || '',
      amount: '',
      notes: '',
    })
    setShowEntryModal(true)
  }

  function openEditEntry(e: any) {
    setEditingEntryId(e.id)
    setEntryForm({
      entry_date: e.entry_date || new Date().toISOString().split('T')[0],
      entry_type: e.entry_type,
      bank_account_id: e.bank_account_id || '',
      amount: String(e.amount ?? 0),
      notes: e.notes || '',
    })
    setShowEntryModal(true)
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const method = editingEntryId ? 'PUT' : 'POST'
    const res = await fetch('/api/cash-bank', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingEntryId || undefined,
        ...entryForm,
        bank_account_id: entryForm.bank_account_id || null,
        amount: parseFloat(entryForm.amount) || 0,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowEntryModal(false)
      setEditingEntryId(null)
      setEntryForm(f => ({ ...f, amount: '', notes: '' }))
      loadData()
    }
  }

  async function handleDeleteEntry(id: string) {
    if (!confirm('Delete this cash/bank entry?')) return
    const res = await fetch(`/api/cash-bank?id=${id}`, { method: 'DELETE' })
    if (res.ok) loadData()
  }

  // One-click correction when actual drawer cash or bank balance differs from ERP
  async function applyCashCorrection(diff: number) {
    if (Math.abs(diff) < 0.01) return
    setSaving(true)
    await fetch('/api/cash-bank', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entry_date: filterDate || new Date().toISOString().split('T')[0],
        entry_type: 'adjustment',
        amount: Number(diff.toFixed(2)),
        notes: `Shop cash tally correction (${diff >= 0 ? '+' : ''}${diff.toFixed(2)})`,
      }),
    })
    setSaving(false)
    setCountedCash('')
    loadData()
  }

  async function applyBankBalanceCorrection(diff: number) {
    if (Math.abs(diff) < 0.01) return
    const banks = data?.banks || []
    if (banks.length === 0) {
      alert('Please add a bank account first so we can adjust its opening balance.')
      return
    }
    setSaving(true)
    const target = banks[0]
    const nextOpening = Number(((Number(target.opening_balance) || 0) + diff).toFixed(2))
    await fetch(`/api/bank-accounts/${target.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bank_name: target.bank_name,
        account_holder: target.account_holder,
        account_number: target.account_number,
        ifsc: target.ifsc,
        upi_id: target.upi_id,
        opening_balance: nextOpening,
      }),
    })
    setSaving(false)
    setActualBank('')
    loadData()
  }

  const s = data?.summary || {
    shopCashBalance: 0, upiNet: 0, bankNet: 0, bankOpeningTotal: 0, bankAndUpiBalance: 0, combinedTotal: 0
  }
  const br = data?.breakdown || {
    cash: { salesIn: 0, payIn: 0, purOut: 0, expOut: 0, payOut: 0, salOut: 0, inflow: 0, outflow: 0, net: 0 },
    upi: { salesIn: 0, payIn: 0, purOut: 0, expOut: 0, payOut: 0, salOut: 0, inflow: 0, outflow: 0, net: 0 },
    bank: { salesIn: 0, payIn: 0, purOut: 0, expOut: 0, payOut: 0, salOut: 0, inflow: 0, outflow: 0, net: 0 },
  }
  const tr = data?.transfers || { cashOpeningAdj: 0, depositedToBank: 0, withdrawnFromBank: 0, bankOpeningTotal: 0 }

  const cashDiff = countedCash !== '' ? (parseFloat(countedCash) || 0) - s.shopCashBalance : null
  const bankDiff = actualBank !== '' ? (parseFloat(actualBank) || 0) - s.bankAndUpiBalance : null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: '#6B1A1A' }}>
            <Landmark size={24} /> Bank Accounts, UPI &amp; Shop Cash Tally
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Add, edit, and reconcile bank accounts, UPI transfers, and shop drawer cash balance
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openAddBank} className="btn-primary flex items-center gap-1.5 text-sm">
            <Plus size={15} /> Add Bank Account
          </button>
          <button onClick={() => openAddEntry('deposit_to_bank')} className="btn-secondary flex items-center gap-1.5 text-sm">
            <ArrowLeftRight size={15} /> Cash ↔ Bank / Adjust Cash
          </button>
        </div>
      </div>

      {/* Date Filter */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-medium text-stone-700">
          {filterDate ? `Showing Tally for ${formatDate(filterDate)}` : 'Showing Overall Live Balances (All Dates)'}
        </div>
        <div className="flex items-center gap-2">
          <input type="date" style={{ width: 170 }} value={filterDate} onChange={e => setFilterDate(e.target.value)} />
          {filterDate && (
            <button onClick={() => setFilterDate('')} className="btn-secondary text-xs py-1.5 px-3">
              All Dates
            </button>
          )}
        </div>
      </div>

      {/* Live Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="stat-card" style={{ borderLeft: '4px solid #16A34A' }}>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 uppercase font-medium"><Wallet size={13} /> Cash in Shop</div>
          <p className="text-xl font-bold text-green-700 mt-1">{formatCurrency(s.shopCashBalance)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #7C3AED' }}>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 uppercase font-medium"><Smartphone size={13} /> UPI Transfers Net</div>
          <p className="text-xl font-bold text-purple-700 mt-1">{formatCurrency(s.upiNet)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #4F46E5' }}>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 uppercase font-medium"><Building2 size={13} /> Bank Transfers Net</div>
          <p className="text-xl font-bold text-indigo-700 mt-1">{formatCurrency(s.bankNet)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #2563EB' }}>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 uppercase font-medium"><Landmark size={13} /> Total Bank + UPI</div>
          <p className="text-xl font-bold text-blue-700 mt-1">{formatCurrency(s.bankAndUpiBalance)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #6B1A1A' }}>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 uppercase font-medium">Shop Cash + Bank</div>
          <p className="text-xl font-bold mt-1" style={{ color: '#6B1A1A' }}>{formatCurrency(s.combinedTotal)}</p>
        </div>
      </div>

      {/* Physical Cash vs Bank/UPI Tally & Correction */}
      <div className="card p-5 space-y-4">
        <h2 className="font-semibold text-base" style={{ color: '#6B1A1A' }}>
          Live Tally Verification &amp; Quick Balance Correction
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl border border-stone-200 space-y-3" style={{ background: '#FAF7F0' }}>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-stone-700">ERP Expected Cash in Shop:</span>
              <strong className="text-green-700">{formatCurrency(s.shopCashBalance)}</strong>
            </div>
            <div>
              <label>Enter Actual Cash Counted in Drawer (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="Count notes & coins in shop drawer…"
                value={countedCash}
                onChange={e => setCountedCash(e.target.value)}
              />
            </div>
            {cashDiff !== null && (
              <div className="space-y-2">
                <div className={`p-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 ${Math.abs(cashDiff) < 0.01 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {Math.abs(cashDiff) < 0.01 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                  {Math.abs(cashDiff) < 0.01
                    ? 'Shop Cash Tallied Perfectly!'
                    : cashDiff > 0
                      ? `Excess Cash in Drawer: +${formatCurrency(cashDiff)}`
                      : `Short Cash in Drawer: ${formatCurrency(cashDiff)}`}
                </div>
                {Math.abs(cashDiff) >= 0.01 && (
                  <button type="button" disabled={saving} onClick={() => applyCashCorrection(cashDiff)} className="btn-primary text-xs w-full" style={{ width: '100%' }}>
                    Update Shop Cash to {formatCurrency(parseFloat(countedCash) || 0)}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-stone-200 space-y-3" style={{ background: '#FAF7F0' }}>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-stone-700">ERP Expected Bank + UPI Balance:</span>
              <strong className="text-blue-700">{formatCurrency(s.bankAndUpiBalance)}</strong>
            </div>
            <div>
              <label>Enter Actual Bank / UPI App Balance (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="Check PhonePe / Bank passbook balance…"
                value={actualBank}
                onChange={e => setActualBank(e.target.value)}
              />
            </div>
            {bankDiff !== null && (
              <div className="space-y-2">
                <div className={`p-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 ${Math.abs(bankDiff) < 0.01 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {Math.abs(bankDiff) < 0.01 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                  {Math.abs(bankDiff) < 0.01
                    ? 'Bank + UPI Tallied Perfectly!'
                    : bankDiff > 0
                      ? `Bank Balance Higher by: +${formatCurrency(bankDiff)}`
                      : `Bank Balance Lower by: ${formatCurrency(bankDiff)}`}
                </div>
                {Math.abs(bankDiff) >= 0.01 && (
                  <button type="button" disabled={saving} onClick={() => applyBankBalanceCorrection(bankDiff)} className="btn-primary text-xs w-full" style={{ width: '100%' }}>
                    Adjust Bank Opening Balance to Match {formatCurrency(parseFloat(actualBank) || 0)}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Added Bank Accounts (with Edit & Delete) */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="font-semibold" style={{ color: '#6B1A1A' }}>Linked Shop Bank Accounts ({data?.banks?.length || 0})</h2>
          <button onClick={openAddBank} className="btn-secondary text-xs py-1.5 px-3">+ Add Bank</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Bank Name</th>
                <th className="px-4 py-3">Account Holder</th>
                <th className="px-4 py-3">Account Number</th>
                <th className="px-4 py-3">IFSC</th>
                <th className="px-4 py-3">Linked UPI ID</th>
                <th className="px-4 py-3 text-right">Opening Balance</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-stone-400">Loading bank accounts…</td></tr>
              ) : (data?.banks || []).length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-stone-400">No bank accounts added yet. Click &quot;Add Bank Account&quot; to add yours.</td></tr>
              ) : (
                data.banks.map((b: any) => (
                  <tr key={b.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-semibold" style={{ color: '#6B1A1A' }}>{b.bank_name}</td>
                    <td className="px-4 py-3">{b.account_holder}</td>
                    <td className="px-4 py-3 font-mono text-xs">{b.account_number || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs">{b.ifsc || '—'}</td>
                    <td className="px-4 py-3 text-purple-700 font-medium">{b.upi_id || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(b.opening_balance)}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEditBank(b)} className="p-1.5 rounded hover:bg-stone-100" title="Edit Bank Account">
                          <Edit2 size={14} className="text-stone-600" />
                        </button>
                        <button onClick={() => handleDeleteBank(b.id, b.bank_name)} className="p-1.5 rounded hover:bg-red-50" title="Delete Bank Account">
                          <Trash2 size={14} className="text-red-500" />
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

      {/* Method-Wise Tally Sheet */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 font-semibold" style={{ color: '#6B1A1A' }}>
          Cash vs UPI vs Bank Tally Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Transaction Head</th>
                <th className="px-4 py-3 text-right">Cash (Shop)</th>
                <th className="px-4 py-3 text-right">UPI</th>
                <th className="px-4 py-3 text-right">Bank Transfer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              <tr><td className="px-4 py-2.5 text-stone-700">(+) Sales Collected</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.cash.salesIn)}</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.upi.salesIn)}</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.bank.salesIn)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(+) Customer Dues Collected</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.cash.payIn)}</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.upi.payIn)}</td><td className="px-4 py-2.5 text-right text-green-700">{formatCurrency(br.bank.payIn)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(-) Purchases Paid</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.cash.purOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.upi.purOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.bank.purOut)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(-) Shop Expenses</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.cash.expOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.upi.expOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.bank.expOut)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(-) Supplier Payments</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.cash.payOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.upi.payOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.bank.payOut)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(-) Employee Salaries Paid</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.cash.salOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.upi.salOut)}</td><td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(br.bank.salOut)}</td></tr>
              <tr><td className="px-4 py-2.5 text-stone-700">(+/-) Opening &amp; Cash↔Bank Transfers</td><td className="px-4 py-2.5 text-right text-stone-700">{formatCurrency(tr.cashOpeningAdj - tr.depositedToBank + tr.withdrawnFromBank)}</td><td className="px-4 py-2.5 text-right text-stone-400">—</td><td className="px-4 py-2.5 text-right text-blue-700">{formatCurrency(tr.bankOpeningTotal + tr.depositedToBank - tr.withdrawnFromBank)}</td></tr>
              <tr className="bg-stone-50 font-bold">
                <td className="px-4 py-3" style={{ color: '#6B1A1A' }}>TALLIED CLOSING BALANCE</td>
                <td className="px-4 py-3 text-right text-green-700">{formatCurrency(s.shopCashBalance)}</td>
                <td className="px-4 py-3 text-right text-purple-700">{formatCurrency(s.upiNet)}</td>
                <td className="px-4 py-3 text-right text-blue-700">{formatCurrency(tr.bankOpeningTotal + br.bank.net + tr.depositedToBank - tr.withdrawnFromBank)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Cash/Bank Transfers History (with Edit & Delete) */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="font-semibold" style={{ color: '#6B1A1A' }}>Cash Deposits, Withdrawals &amp; Adjustments</h2>
          <button onClick={() => openAddEntry('adjustment')} className="btn-secondary text-xs py-1.5 px-3">+ Add Adjustment</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Bank Account</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(data?.entries || []).length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-stone-400">No cash/bank transfers recorded yet</td></tr>
              ) : (
                data.entries.map((e: any) => (
                  <tr key={e.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 text-stone-600">{formatDate(e.entry_date)}</td>
                    <td className="px-4 py-3 font-medium capitalize">{String(e.entry_type).replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 text-stone-600">{e.bank_accounts?.bank_name || 'Shop Cash Drawer'}</td>
                    <td className="px-4 py-3 text-stone-500">{e.notes || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(e.amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEditEntry(e)} className="p-1.5 rounded hover:bg-stone-100" title="Edit Entry">
                          <Edit2 size={14} className="text-stone-600" />
                        </button>
                        <button onClick={() => handleDeleteEntry(e.id)} className="p-1.5 rounded hover:bg-red-50" title="Delete Entry">
                          <Trash2 size={14} className="text-red-500" />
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

      {/* Add / Edit Bank Account Modal */}
      {showBankModal && (
        <div className="modal-overlay" onClick={() => setShowBankModal(false)}>
          <div className="modal-box" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>
                {editingBankId ? 'Edit Bank Account' : 'Add Shop Bank Account'}
              </h2>
              <button onClick={() => setShowBankModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveBank} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label>Bank Name *</label><input required value={bankForm.bank_name} onChange={e => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="SBI / HDFC / ICICI" /></div>
                <div><label>Account Holder</label><input value={bankForm.account_holder} onChange={e => setBankForm({ ...bankForm, account_holder: e.target.value })} /></div>
                <div><label>Account Number</label><input value={bankForm.account_number} onChange={e => setBankForm({ ...bankForm, account_number: e.target.value })} placeholder="XXXX1234" /></div>
                <div><label>IFSC Code</label><input value={bankForm.ifsc} onChange={e => setBankForm({ ...bankForm, ifsc: e.target.value.toUpperCase() })} placeholder="SBIN0001234" /></div>
                <div><label>Linked UPI ID</label><input value={bankForm.upi_id} onChange={e => setBankForm({ ...bankForm, upi_id: e.target.value })} placeholder="khushisarees@ybl" /></div>
                <div><label>Opening Bank Balance (₹)</label><input type="number" step="0.01" value={bankForm.opening_balance} onChange={e => setBankForm({ ...bankForm, opening_balance: e.target.value })} placeholder="0.00" /></div>
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowBankModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : editingBankId ? 'Update Bank Account' : 'Save Bank Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Cash-Bank Entry Modal */}
      {showEntryModal && (
        <div className="modal-overlay" onClick={() => setShowEntryModal(false)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>
                {editingEntryId ? 'Edit Cash / Bank Entry' : 'Cash / Bank Transfer & Opening Balance'}
              </h2>
              <button onClick={() => setShowEntryModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveEntry} className="space-y-4">
              <div>
                <label>Entry Type *</label>
                <select value={entryForm.entry_type} onChange={e => setEntryForm({ ...entryForm, entry_type: e.target.value as any })}>
                  <option value="deposit_to_bank">Deposit Shop Cash → Bank</option>
                  <option value="withdraw_from_bank">Withdraw Bank → Shop Cash</option>
                  <option value="cash_opening">Add Opening Shop Cash</option>
                  <option value="adjustment">Cash Adjustment (+/-)</option>
                </select>
              </div>
              {(entryForm.entry_type === 'deposit_to_bank' || entryForm.entry_type === 'withdraw_from_bank') && (
                <div>
                  <label>Select Bank Account</label>
                  <select value={entryForm.bank_account_id} onChange={e => setEntryForm({ ...entryForm, bank_account_id: e.target.value })}>
                    <option value="">-- General Bank Account --</option>
                    {(data?.banks || []).map((b: any) => (
                      <option key={b.id} value={b.id}>{b.bank_name} ({b.account_number || b.upi_id || 'Bank'})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><label>Amount (₹) * (use negative for reduction)</label><input type="number" step="0.01" required value={entryForm.amount} onChange={e => setEntryForm({ ...entryForm, amount: e.target.value })} /></div>
                <div><label>Date *</label><input type="date" required value={entryForm.entry_date} onChange={e => setEntryForm({ ...entryForm, entry_date: e.target.value })} /></div>
              </div>
              <div><label>Notes</label><textarea rows={2} value={entryForm.notes} onChange={e => setEntryForm({ ...entryForm, notes: e.target.value })} placeholder="e.g., Evening cash deposited to SBI" /></div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowEntryModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : editingEntryId ? 'Update Entry' : 'Save Entry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
