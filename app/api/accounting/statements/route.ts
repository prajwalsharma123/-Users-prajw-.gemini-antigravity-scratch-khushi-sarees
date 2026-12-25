import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const [{ data: accounts }, { data: auditLogs }] = await Promise.all([
    supabase.from('accounts').select('*').order('code'),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
  ])

  const list = accounts || []
  const assets = list.filter(a => a.type === 'asset')
  const liabilities = list.filter(a => a.type === 'liability')
  const equity = list.filter(a => a.type === 'equity')
  const income = list.filter(a => a.type === 'income')
  const expenses = list.filter(a => a.type === 'expense')

  const sumBal = (rows: any[]) => Number(rows.reduce((s, r) => s + Number(r.current_balance || 0), 0).toFixed(2))

  const totalAssets = sumBal(assets)
  const totalLiabilities = sumBal(liabilities)
  const totalEquityBase = sumBal(equity)
  const totalIncome = sumBal(income)
  const totalExpenses = sumBal(expenses)
  const netProfit = Number((totalIncome - totalExpenses).toFixed(2))
  const totalLiabilitiesAndEquity = Number((totalLiabilities + totalEquityBase + netProfit).toFixed(2))

  const outGstAcc = list.find(a => a.code === '2100')
  const inGstAcc = list.find(a => a.code === '2200')
  const outputGst = Number(outGstAcc?.current_balance || 0)
  const inputGst = Number(inGstAcc?.current_balance || 0)

  const salesRev = Number(list.find(a => a.code === '4001')?.current_balance || 0)
  const cogs = Number(list.find(a => a.code === '5001')?.current_balance || 0)
  const grossProfit = Number((salesRev - cogs).toFixed(2))

  return NextResponse.json({
    balanceSheet: {
      assets,
      liabilities,
      equity,
      totalAssets,
      totalLiabilities,
      totalEquityBase,
      netProfit,
      totalLiabilitiesAndEquity,
      isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.05,
    },
    profitLoss: {
      income,
      expenses,
      salesRev,
      cogs,
      grossProfit,
      totalIncome,
      totalExpenses,
      netProfit,
    },
    gstSummary: {
      outputGst,
      inputGst,
      netGstPayable: Number((outputGst - inputGst).toFixed(2)),
    },
    auditLogs: auditLogs || [],
  })
}
