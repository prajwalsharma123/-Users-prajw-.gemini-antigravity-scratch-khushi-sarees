'use client'
import { useEffect, useState } from 'react'
import { formatCurrency, formatDate } from '@/lib/utils'
import { BookOpen, RefreshCw, Plus, Search, CheckCircle2, AlertTriangle, X, Download, Trash2, ShieldCheck, FileSpreadsheet } from 'lucide-react'

type Tab = 'coa' | 'journal' | 'ledger' | 'daybook' | 'cashbook' | 'trial' | 'statements' | 'audit'

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [headers.map(escape).join(','), ...rows.map(r => r.map(escape).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function AccountingPage() {
  const [tab, setTab] = useState<Tab>('coa')
  const [accounts, setAccounts] = useState<any[]>([])
  const [journals, setJournals] = useState<any[]>([])
  const [trial, setTrial] = useState<any>(null)
  const [cashbook, setCashbook] = useState<any>(null)
  const [daybook, setDaybook] = useState<any[]>([])
  const [ledger, setLedger] = useState<any[]>([])
  const [statements, setStatements] = useState<any>(null)
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [search, setSearch] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [showManualModal, setShowManualModal] = useState(false)
  const [manualDesc, setManualDesc] = useState('')
  const [manualDate, setManualDate] = useState(new Date().toISOString().split('T')[0])
  const [manualLines, setManualLines] = useState([
    { account_id: '', debit: '', credit: '' },
    { account_id: '', debit: '', credit: '' },
  ])

  async function loadAll() {
    setLoading(true)
    try {
      const [accRes, jrnRes, trRes, cbRes, dbRes, stmtRes] = await Promise.all([
        fetch('/api/accounting/accounts'),
        fetch('/api/accounting/journal'),
        fetch('/api/accounting/trial-balance'),
        fetch('/api/accounting/cashbook'),
        fetch(`/api/accounting/daybook?date=${date}`),
        fetch('/api/accounting/statements'),
      ])
      const accData = await accRes.json()
      setAccounts(Array.isArray(accData) ? accData : [])
      setJournals(await jrnRes.json().then(d => Array.isArray(d) ? d : []))
      setTrial(await trRes.json())
      setCashbook(await cbRes.json())
      setDaybook(await dbRes.json().then(d => Array.isArray(d) ? d : []))
      const stmtData = await stmtRes.json()
      setStatements(stmtData && !stmtData.error ? stmtData : null)
      if (!selectedAccountId && Array.isArray(accData) && accData.length > 0) {
        setSelectedAccountId(accData[0].id)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadAll() }, [date])

  useEffect(() => {
    if (!selectedAccountId) return
    fetch(`/api/accounting/ledger?accountId=${selectedAccountId}`)
      .then(r => r.json())
      .then(d => setLedger(Array.isArray(d) ? d : []))
      .catch(() => setLedger([]))
  }, [selectedAccountId, journals])

  async function handleSync() {
    setSyncing(true)
    setSyncMsg('')
    try {
      const res = await fetch('/api/accounting/sync', { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setSyncMsg(`Synced ${data.synced ?? 0} transactions into double-entry ledger.`)
        await loadAll()
      } else {
        setSyncMsg(data.error || 'Sync failed')
      }
    } finally {
      setSyncing(false)
    }
  }

  async function handleDeleteManualJournal(id: string) {
    if (!confirm('Delete this manual journal entry and reverse its account balances?')) return
    const res = await fetch(`/api/accounting/journal?id=${id}`, { method: 'DELETE' })
    const data = await res.json()
    if (!res.ok) {
      alert(data.error || 'Failed to delete entry')
      return
    }
    await loadAll()
  }

  async function handleCreateManualJournal(e: React.FormEvent) {
    e.preventDefault()
    const cleanLines = manualLines
      .filter(l => l.account_id && (Number(l.debit) > 0 || Number(l.credit) > 0))
      .map(l => ({ account_id: l.account_id, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 }))
    if (cleanLines.length < 2) {
      alert('At least 2 balanced lines are required.')
      return
    }
    const res = await fetch('/api/accounting/journal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entry_date: manualDate, description: manualDesc, lines: cleanLines }),
    })
    const data = await res.json()
    if (!res.ok) {
      alert(data.error || 'Failed to post journal entry')
      return
    }
    setShowManualModal(false)
    setManualDesc('')
    setManualLines([
      { account_id: '', debit: '', credit: '' },
      { account_id: '', debit: '', credit: '' },
    ])
    await loadAll()
  }

  const filteredAccounts = accounts.filter(a =>
    !search ||
    a.name?.toLowerCase().includes(search.toLowerCase()) ||
    a.code?.toLowerCase().includes(search.toLowerCase()) ||
    a.type?.toLowerCase().includes(search.toLowerCase())
  )

  const filteredJournals = journals.filter(j =>
    !search ||
    j.description?.toLowerCase().includes(search.toLowerCase()) ||
    j.reference_type?.toLowerCase().includes(search.toLowerCase())
  )

  // Compute running balance for General Ledger
  const selectedAccount = accounts.find(a => a.id === selectedAccountId)
  const isDebitNormal = selectedAccount?.type === 'asset' || selectedAccount?.type === 'expense'
  const ledgerWithRunning = (() => {
    const asc = [...ledger].sort((a, b) => (a.entry_date || '').localeCompare(b.entry_date || ''))
    let bal = Number(selectedAccount?.opening_balance || 0)
    const computed = asc.map(row => {
      const dr = Number(row.debit || 0)
      const cr = Number(row.credit || 0)
      bal += isDebitNormal ? (dr - cr) : (cr - dr)
      return { ...row, running_balance: bal }
    })
    return computed.reverse()
  })()

  const tabs: { id: Tab; label: string }[] = [
    { id: 'coa', label: 'Chart of Accounts' },
    { id: 'statements', label: 'Balance Sheet & P&L' },
    { id: 'journal', label: 'Journal Entries' },
    { id: 'ledger', label: 'General Ledger' },
    { id: 'trial', label: 'Trial Balance' },
    { id: 'daybook', label: 'Day Book' },
    { id: 'cashbook', label: 'Cash Book' },
    { id: 'audit', label: 'Audit Trail' },
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#6B1D2F] flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#C5A059]" />
            Double-Entry Accounting & Statements
          </h1>
          <p className="text-sm text-[#6B5B53]">
            Automated real-time ledger posting, Trial Balance, Balance Sheet, P&L, GST & Audit Trail
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-[#6B1D2F] text-sm font-medium hover:bg-[#FAF6F0] disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Reconcile & Sync Ledger'}
          </button>
          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6B1D2F] text-white text-sm font-medium hover:bg-[#521523]"
          >
            <Plus className="w-4 h-4" />
            Manual Journal Entry
          </button>
        </div>
      </div>

      {syncMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <span>{syncMsg}</span>
          <button onClick={() => setSyncMsg('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-[#E6DCD2]">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#6B1D2F] text-white'
                  : 'bg-[#FAF6F0] text-[#5C4B43] hover:bg-[#EFE6DB]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-60">
          <Search className="w-4 h-4 text-[#8C7A70] absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search accounts or entries..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#E6DCD2] rounded-lg focus:outline-none focus:border-[#6B1D2F]"
          />
        </div>
      </div>

      {loading && accounts.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E6DCD2] p-10 text-center text-sm text-[#8C7A70]">
          Loading accounting books...
        </div>
      ) : (
        <>
          {/* CHART OF ACCOUNTS */}
          {tab === 'coa' && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E6DCD2] flex items-center justify-between bg-[#FAF6F0]">
                <span className="text-sm font-semibold text-[#6B1D2F]">
                  Chart of Accounts ({filteredAccounts.length})
                </span>
                <button
                  onClick={() => downloadCSV(
                    'chart-of-accounts.csv',
                    ['Code', 'Account Name', 'Type', 'Opening Balance', 'Current Balance'],
                    filteredAccounts.map(a => [a.code, a.name, a.type, a.opening_balance || 0, a.current_balance || 0])
                  )}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#C5A059] text-xs font-medium text-[#6B1D2F] bg-white hover:bg-[#FAF6F0]"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Code</th>
                      <th className="px-4 py-2.5 text-left">Account Name</th>
                      <th className="px-4 py-2.5 text-left">Type</th>
                      <th className="px-4 py-2.5 text-right">Opening</th>
                      <th className="px-4 py-2.5 text-right">Current Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8E0]">
                    {filteredAccounts.map(a => (
                      <tr key={a.id} className="hover:bg-[#FAF6F0]/60">
                        <td className="px-4 py-2.5 font-mono text-xs text-[#8C7A70]">{a.code}</td>
                        <td className="px-4 py-2.5 font-medium text-[#2C1810]">{a.name}</td>
                        <td className="px-4 py-2.5 capitalize text-xs">
                          <span className="px-2 py-0.5 rounded-full bg-[#FAF6F0] border border-[#E6DCD2] text-[#6B1D2F]">
                            {a.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#6B5B53]">{formatCurrency(a.opening_balance || 0)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#2C1810]">{formatCurrency(a.current_balance || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BALANCE SHEET, P&L & GST STATEMENTS */}
          {tab === 'statements' && statements && (
            <div className="space-y-4">
              {/* Equation Banner */}
              <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                statements.balanceSheet.isBalanced
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                <div className="flex items-center gap-2.5">
                  {statements.balanceSheet.isBalanced
                    ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    : <AlertTriangle className="w-5 h-5 text-amber-600" />}
                  <div>
                    <div className="font-semibold text-sm">
                      Accounting Equation: {statements.balanceSheet.isBalanced ? 'Balanced (Assets = Liabilities + Equity + Net Profit)' : 'Imbalance Detected — Click Reconcile & Sync Ledger'}
                    </div>
                    <div className="text-xs opacity-80">
                      Total Assets: {formatCurrency(statements.balanceSheet.totalAssets)} | Liabilities + Equity + Net Profit: {formatCurrency(statements.balanceSheet.totalLiabilitiesAndEquity)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => downloadCSV(
                    'financial-statements.csv',
                    ['Statement', 'Account', 'Amount'],
                    [
                      ...statements.balanceSheet.assets.map((a: any) => ['Asset', a.name, a.current_balance || 0]),
                      ...statements.balanceSheet.liabilities.map((a: any) => ['Liability', a.name, a.current_balance || 0]),
                      ...statements.balanceSheet.equity.map((a: any) => ['Equity', a.name, a.current_balance || 0]),
                      ['P&L', 'Gross Profit', statements.profitLoss.grossProfit],
                      ['P&L', 'Net Profit', statements.profitLoss.netProfit],
                      ['GST', 'Output GST', statements.gstSummary.outputGst],
                      ['GST', 'Input GST', statements.gstSummary.inputGst],
                      ['GST', 'Net GST Payable', statements.gstSummary.netGstPayable],
                    ]
                  )}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-current text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Statements CSV
                </button>
              </div>

              {/* KPI Cards: P&L + GST */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-xl border border-[#E6DCD2]">
                  <div className="text-xs text-[#8C7A70]">Sales Revenue</div>
                  <div className="text-xl font-bold text-[#6B1D2F] mt-1">{formatCurrency(statements.profitLoss.salesRev)}</div>
                  <div className="text-xs text-[#6B5B53] mt-0.5">COGS: {formatCurrency(statements.profitLoss.cogs)}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E6DCD2]">
                  <div className="text-xs text-[#8C7A70]">Gross Profit</div>
                  <div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(statements.profitLoss.grossProfit)}</div>
                  <div className="text-xs text-[#6B5B53] mt-0.5">Total Income: {formatCurrency(statements.profitLoss.totalIncome)}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E6DCD2]">
                  <div className="text-xs text-[#8C7A70]">Net Profit</div>
                  <div className={`text-xl font-bold mt-1 ${statements.profitLoss.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {formatCurrency(statements.profitLoss.netProfit)}
                  </div>
                  <div className="text-xs text-[#6B5B53] mt-0.5">Total Expenses: {formatCurrency(statements.profitLoss.totalExpenses)}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E6DCD2]">
                  <div className="text-xs text-[#8C7A70]">Net GST Payable</div>
                  <div className="text-xl font-bold text-[#6B1D2F] mt-1">{formatCurrency(statements.gstSummary.netGstPayable)}</div>
                  <div className="text-xs text-[#6B5B53] mt-0.5">
                    Out: {formatCurrency(statements.gstSummary.outputGst)} | In: {formatCurrency(statements.gstSummary.inputGst)}
                  </div>
                </div>
              </div>

              {/* Balance Sheet Columns */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
                  <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] font-semibold text-sm text-[#6B1D2F]">
                    Assets
                  </div>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-[#F0E8E0]">
                      {statements.balanceSheet.assets.map((a: any) => (
                        <tr key={a.id}>
                          <td className="px-4 py-2 text-[#2C1810]">{a.name}</td>
                          <td className="px-4 py-2 text-right font-medium">{formatCurrency(a.current_balance || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#FAF6F0] font-bold text-[#6B1D2F]">
                      <tr>
                        <td className="px-4 py-2.5">Total Assets</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(statements.balanceSheet.totalAssets)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
                  <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] font-semibold text-sm text-[#6B1D2F]">
                    Liabilities & Owner&apos;s Equity
                  </div>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-[#F0E8E0]">
                      {statements.balanceSheet.liabilities.map((a: any) => (
                        <tr key={a.id}>
                          <td className="px-4 py-2 text-[#2C1810]">{a.name} <span className="text-xs text-[#8C7A70]">(Liability)</span></td>
                          <td className="px-4 py-2 text-right font-medium">{formatCurrency(a.current_balance || 0)}</td>
                        </tr>
                      ))}
                      {statements.balanceSheet.equity.map((a: any) => (
                        <tr key={a.id}>
                          <td className="px-4 py-2 text-[#2C1810]">{a.name} <span className="text-xs text-[#8C7A70]">(Equity)</span></td>
                          <td className="px-4 py-2 text-right font-medium">{formatCurrency(a.current_balance || 0)}</td>
                        </tr>
                      ))}
                      <tr>
                        <td className="px-4 py-2 text-[#2C1810]">Retained / Current Net Profit</td>
                        <td className="px-4 py-2 text-right font-medium">{formatCurrency(statements.balanceSheet.netProfit)}</td>
                      </tr>
                    </tbody>
                    <tfoot className="bg-[#FAF6F0] font-bold text-[#6B1D2F]">
                      <tr>
                        <td className="px-4 py-2.5">Total Liabilities & Equity</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(statements.balanceSheet.totalLiabilitiesAndEquity)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* JOURNAL ENTRIES */}
          {tab === 'journal' && (
            <div className="space-y-3">
              {filteredJournals.length === 0 ? (
                <div className="bg-white rounded-xl border border-[#E6DCD2] p-8 text-center text-sm text-[#8C7A70]">
                  No journal entries found.
                </div>
              ) : filteredJournals.map(j => (
                <div key={j.id} className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAF6F0] border-b border-[#E6DCD2] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-[#8C7A70] mr-2">{formatDate(j.entry_date)}</span>
                      <span className="font-semibold text-sm text-[#2C1810]">{j.description}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E6DCD2] text-xs uppercase text-[#6B1D2F]">
                        {j.reference_type || 'entry'}
                      </span>
                      {j.reference_type === 'manual' && (
                        <button
                          onClick={() => handleDeleteManualJournal(j.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                          title="Delete manual journal entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[#F5EFEA]">
                      {(j.lines || []).map((l: any) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2 font-mono text-[#8C7A70] w-24">{l.account_code}</td>
                          <td className="px-4 py-2 text-[#2C1810] font-medium">{l.account_name}</td>
                          <td className="px-4 py-2 text-right w-32 text-emerald-700 font-medium">
                            {Number(l.debit) > 0 ? formatCurrency(l.debit) : '—'}
                          </td>
                          <td className="px-4 py-2 text-right w-32 text-[#6B1D2F] font-medium">
                            {Number(l.credit) > 0 ? formatCurrency(l.credit) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* GENERAL LEDGER WITH RUNNING BALANCE */}
          {tab === 'ledger' && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-[#5C4B43]">Account:</label>
                  <select
                    value={selectedAccountId}
                    onChange={e => setSelectedAccountId(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-[#E6DCD2] rounded-lg bg-white"
                  >
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => downloadCSV(
                    `ledger-${selectedAccount?.code || 'account'}.csv`,
                    ['Date', 'Description', 'Ref Type', 'Debit', 'Credit', 'Running Balance'],
                    ledgerWithRunning.map(l => [l.entry_date, l.description, l.reference_type || '', l.debit || 0, l.credit || 0, l.running_balance])
                  )}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#C5A059] text-xs font-medium text-[#6B1D2F] bg-white hover:bg-[#FAF6F0]"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Date</th>
                      <th className="px-4 py-2.5 text-left">Particulars</th>
                      <th className="px-4 py-2.5 text-left">Ref</th>
                      <th className="px-4 py-2.5 text-right">Debit</th>
                      <th className="px-4 py-2.5 text-right">Credit</th>
                      <th className="px-4 py-2.5 text-right">Running Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E8E0]">
                    {ledgerWithRunning.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-6 text-center text-[#8C7A70]">No ledger postings for this account.</td></tr>
                    ) : ledgerWithRunning.map((l, idx) => (
                      <tr key={l.id || idx} className="hover:bg-[#FAF6F0]/60">
                        <td className="px-4 py-2 text-xs text-[#6B5B53]">{formatDate(l.entry_date)}</td>
                        <td className="px-4 py-2 text-[#2C1810]">{l.description}</td>
                        <td className="px-4 py-2 text-xs uppercase text-[#8C7A70]">{l.reference_type}</td>
                        <td className="px-4 py-2 text-right text-emerald-700">{Number(l.debit) > 0 ? formatCurrency(l.debit) : '—'}</td>
                        <td className="px-4 py-2 text-right text-[#6B1D2F]">{Number(l.credit) > 0 ? formatCurrency(l.credit) : '—'}</td>
                        <td className="px-4 py-2 text-right font-semibold text-[#2C1810]">{formatCurrency(l.running_balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TRIAL BALANCE */}
          {tab === 'trial' && trial && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#6B1D2F]">Trial Balance</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    trial.isBalanced ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {trial.isBalanced ? 'Balanced' : 'Unbalanced'}
                  </span>
                </div>
                <button
                  onClick={() => downloadCSV(
                    'trial-balance.csv',
                    ['Code', 'Account', 'Type', 'Debit', 'Credit'],
                    (trial.accounts || trial.rows || []).map((r: any) => [r.code, r.name, r.type, r.debit || 0, r.credit || 0])
                  )}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#C5A059] text-xs font-medium text-[#6B1D2F] bg-white hover:bg-[#FAF6F0]"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Code</th>
                    <th className="px-4 py-2.5 text-left">Account</th>
                    <th className="px-4 py-2.5 text-left">Type</th>
                    <th className="px-4 py-2.5 text-right">Debit</th>
                    <th className="px-4 py-2.5 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0]">
                  {(trial.accounts || trial.rows || []).map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2 font-mono text-xs text-[#8C7A70]">{r.code}</td>
                      <td className="px-4 py-2 font-medium">{r.name}</td>
                      <td className="px-4 py-2 capitalize text-xs text-[#6B5B53]">{r.type}</td>
                      <td className="px-4 py-2 text-right">{Number(r.debit) > 0 ? formatCurrency(r.debit) : '—'}</td>
                      <td className="px-4 py-2 text-right">{Number(r.credit) > 0 ? formatCurrency(r.credit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#FAF6F0] font-bold text-[#6B1D2F]">
                  <tr>
                    <td colSpan={3} className="px-4 py-2.5">Total</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(trial.totalDebit || 0)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(trial.totalCredit || 0)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* DAY BOOK */}
          {tab === 'daybook' && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#6B1D2F]">Day Book</span>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="px-3 py-1 text-sm border border-[#E6DCD2] rounded-lg bg-white"
                />
              </div>
              <table className="w-full text-sm">
                <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Type</th>
                    <th className="px-4 py-2.5 text-left">Description</th>
                    <th className="px-4 py-2.5 text-left">Mode</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0]">
                  {daybook.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-6 text-center text-[#8C7A70]">No transactions recorded on {date}.</td></tr>
                  ) : daybook.map((d, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2 text-xs font-semibold uppercase text-[#6B1D2F]">{d.type}</td>
                      <td className="px-4 py-2">{d.description}</td>
                      <td className="px-4 py-2 text-xs capitalize text-[#6B5B53]">{d.mode || '—'}</td>
                      <td className="px-4 py-2 text-right font-semibold">{formatCurrency(d.amount || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* CASH BOOK */}
          {tab === 'cashbook' && cashbook && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#6B1D2F]">Cash Book</span>
                <div className="text-xs font-semibold text-[#6B1D2F]">
                  Closing Cash Balance: {formatCurrency(cashbook.closingBalance || 0)}
                </div>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Date</th>
                    <th className="px-4 py-2.5 text-left">Particulars</th>
                    <th className="px-4 py-2.5 text-right">Cash In</th>
                    <th className="px-4 py-2.5 text-right">Cash Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0]">
                  {(cashbook.entries || []).map((c: any, i: number) => (
                    <tr key={i}>
                      <td className="px-4 py-2 text-xs text-[#6B5B53]">{formatDate(c.date)}</td>
                      <td className="px-4 py-2">{c.description}</td>
                      <td className="px-4 py-2 text-right text-emerald-700">{c.inflow > 0 ? formatCurrency(c.inflow) : '—'}</td>
                      <td className="px-4 py-2 text-right text-red-700">{c.outflow > 0 ? formatCurrency(c.outflow) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* AUDIT TRAIL */}
          {tab === 'audit' && (
            <div className="bg-white rounded-xl border border-[#E6DCD2] overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#E6DCD2] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#6B1D2F]" />
                <span className="text-sm font-semibold text-[#6B1D2F]">Immutable Audit Trail (Latest 50 Events)</span>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-[#FAF6F0] text-[#5C4B43] text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Timestamp</th>
                    <th className="px-4 py-2.5 text-left">Action</th>
                    <th className="px-4 py-2.5 text-left">Module</th>
                    <th className="px-4 py-2.5 text-left">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8E0]">
                  {(!statements?.auditLogs || statements.auditLogs.length === 0) ? (
                    <tr><td colSpan={4} className="px-4 py-6 text-center text-[#8C7A70]">No audit events recorded yet.</td></tr>
                  ) : statements.auditLogs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-[#FAF6F0]/60">
                      <td className="px-4 py-2 text-xs text-[#6B5B53] whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                          log.action?.toLowerCase() === 'delete' ? 'bg-red-100 text-red-800' :
                          log.action?.toLowerCase() === 'update' ? 'bg-amber-100 text-amber-800' :
                          'bg-emerald-100 text-emerald-800'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-xs font-mono text-[#6B5B53]">{log.table_name}</td>
                      <td className="px-4 py-2 text-[#2C1810]">{log.new_data?.summary || log.record_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Manual Journal Entry Modal */}
      {showManualModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 border border-[#E6DCD2]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#6B1D2F]">New Manual Journal Entry</h2>
              <button onClick={() => setShowManualModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleCreateManualJournal} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#5C4B43]">Date</label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={e => setManualDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-[#E6DCD2] rounded-lg text-sm"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[#5C4B43]">Narration / Description</label>
                  <input
                    value={manualDesc}
                    onChange={e => setManualDesc(e.target.value)}
                    placeholder="e.g., Owner capital infusion / adjustment"
                    className="w-full mt-1 px-3 py-2 border border-[#E6DCD2] rounded-lg text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                {manualLines.map((line, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={line.account_id}
                      onChange={e => {
                        const copy = [...manualLines]
                        copy[i].account_id = e.target.value
                        setManualLines(copy)
                      }}
                      className="col-span-6 px-2.5 py-2 border border-[#E6DCD2] rounded-lg text-sm"
                    >
                      <option value="">Select Account...</option>
                      {accounts.map(a => (
                        <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Debit"
                      value={line.debit}
                      onChange={e => {
                        const copy = [...manualLines]
                        copy[i].debit = e.target.value
                        if (e.target.value) copy[i].credit = ''
                        setManualLines(copy)
                      }}
                      className="col-span-3 px-2.5 py-2 border border-[#E6DCD2] rounded-lg text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Credit"
                      value={line.credit}
                      onChange={e => {
                        const copy = [...manualLines]
                        copy[i].credit = e.target.value
                        if (e.target.value) copy[i].debit = ''
                        setManualLines(copy)
                      }}
                      className="col-span-3 px-2.5 py-2 border border-[#E6DCD2] rounded-lg text-sm"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setManualLines([...manualLines, { account_id: '', debit: '', credit: '' }])}
                  className="text-xs font-semibold text-[#6B1D2F] hover:underline"
                >
                  + Add Line
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#E6DCD2] text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#6B1D2F] text-white text-sm font-medium"
                >
                  Post Balanced Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
