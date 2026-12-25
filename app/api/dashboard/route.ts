import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const daysParam = parseInt(searchParams.get('days') || '14', 10)
  const days = Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 90 ? daysParam : 14

  const now = new Date()
  const today = now.toISOString().split('T')[0]
  const monthStart = today.substring(0, 7) + '-01'
  const startRange = new Date(now)
  startRange.setDate(startRange.getDate() - (days - 1))
  const rangeStartStr = startRange.toISOString().split('T')[0]

  const [
    { data: allSales },
    { data: allPurchases },
    { data: allExpenses },
    { data: customers },
    { data: suppliers },
    { data: products },
    { data: recentSales },
    { data: lowStock },
    { data: bankAccounts },
    { data: cashBankEntries },
    { data: allPayments },
    { data: allSalaries },
  ] = await Promise.all([
    supabase.from('sales').select('sale_date,total_amount,paid_amount,payment_method,is_return').eq('is_return', false),
    supabase.from('purchases').select('purchase_date,total_amount,paid_amount,payment_method,is_return').eq('is_return', false),
    supabase.from('expenses').select('expense_date,amount,payment_method'),
    supabase.from('customers').select('current_balance'),
    supabase.from('suppliers').select('current_balance'),
    supabase.from('products').select('current_stock,selling_price,purchase_price,min_stock_alert,name,sku'),
    supabase
      .from('sales')
      .select('id,invoice_number,sale_date,total_amount,payment_status,customers(name)')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('products')
      .select('id,name,sku,current_stock,min_stock_alert')
      .lte('current_stock', 5)
      .eq('is_active', true)
      .limit(10),
    supabase.from('bank_accounts').select('opening_balance'),
    supabase.from('cash_bank_entries').select('entry_type,amount'),
    supabase.from('payments').select('amount,payment_type,payment_method'),
    supabase.from('salary_records').select('paid_amount,payment_method'),
  ])

  const todaySalesList = (allSales || []).filter(r => r.sale_date === today)
  const monthlySalesList = (allSales || []).filter(r => r.sale_date >= monthStart)
  const monthlyPurchasesList = (allPurchases || []).filter(r => r.purchase_date >= monthStart)
  const todayExpensesList = (allExpenses || []).filter(r => r.expense_date === today)

  // Build day-wise summary for the requested window
  const dayMap: Record<string, {
    date: string
    salesCount: number
    salesTotal: number
    collectedTotal: number
    purchasesTotal: number
    expensesTotal: number
    netCashflow: number
  }> = {}

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = d.toISOString().split('T')[0]
    dayMap[key] = {
      date: key,
      salesCount: 0,
      salesTotal: 0,
      collectedTotal: 0,
      purchasesTotal: 0,
      expensesTotal: 0,
      netCashflow: 0,
    }
  }

  for (const s of allSales || []) {
    if (s.sale_date >= rangeStartStr && dayMap[s.sale_date]) {
      dayMap[s.sale_date].salesCount += 1
      dayMap[s.sale_date].salesTotal += s.total_amount || 0
      dayMap[s.sale_date].collectedTotal += s.paid_amount || 0
    }
  }
  for (const p of allPurchases || []) {
    if (p.purchase_date >= rangeStartStr && dayMap[p.purchase_date]) {
      dayMap[p.purchase_date].purchasesTotal += p.total_amount || 0
    }
  }
  for (const e of allExpenses || []) {
    if (e.expense_date >= rangeStartStr && dayMap[e.expense_date]) {
      dayMap[e.expense_date].expensesTotal += e.amount || 0
    }
  }

  const dayWiseData = Object.values(dayMap).map(d => ({
    ...d,
    netCashflow: d.salesTotal - d.purchasesTotal - d.expensesTotal,
  }))

  const netMethod = (m: 'cash' | 'upi' | 'bank') => {
    const ins = (allSales || []).filter(r => r.payment_method === m).reduce((s, r) => s + Number(r.paid_amount || 0), 0)
      + (allPayments || []).filter(r => r.payment_type === 'received' && r.payment_method === m).reduce((s, r) => s + Number(r.amount || 0), 0)
    const outs = (allPurchases || []).filter(r => r.payment_method === m).reduce((s, r) => s + Number(r.paid_amount || 0), 0)
      + (allExpenses || []).filter(r => r.payment_method === m).reduce((s, r) => s + Number(r.amount || 0), 0)
      + (allPayments || []).filter(r => r.payment_type === 'paid' && r.payment_method === m).reduce((s, r) => s + Number(r.amount || 0), 0)
      + (allSalaries || []).filter(r => r.payment_method === m).reduce((s, r) => s + Number(r.paid_amount || 0), 0)
    return ins - outs
  }

  const cashAdj = (cashBankEntries || []).filter(e => e.entry_type === 'cash_opening' || e.entry_type === 'adjustment').reduce((s, e) => s + Number(e.amount || 0), 0)
  const dep = (cashBankEntries || []).filter(e => e.entry_type === 'deposit_to_bank').reduce((s, e) => s + Number(e.amount || 0), 0)
  const wdr = (cashBankEntries || []).filter(e => e.entry_type === 'withdraw_from_bank').reduce((s, e) => s + Number(e.amount || 0), 0)
  const bankOpen = (bankAccounts || []).reduce((s, b) => s + Number(b.opening_balance || 0), 0)

  const cashBalance = cashAdj + netMethod('cash') - dep + wdr
  const bankAndUpiBalance = bankOpen + netMethod('upi') + netMethod('bank') + dep - wdr

  const stats = {
    todaySales: todaySalesList.reduce((s, r) => s + (r.total_amount || 0), 0),
    todayCollected: todaySalesList.reduce((s, r) => s + (r.paid_amount || 0), 0),
    monthlySales: monthlySalesList.reduce((s, r) => s + (r.total_amount || 0), 0),
    monthlyPurchases: monthlyPurchasesList.reduce((s, r) => s + (r.total_amount || 0), 0),
    dailyExpenses: todayExpensesList.reduce((s, r) => s + (r.amount || 0), 0),
    cashBalance,
    bankAndUpiBalance,
    customerOutstanding: (customers || []).reduce((s, r) => s + Math.max(0, r.current_balance || 0), 0),
    supplierOutstanding: (suppliers || []).reduce((s, r) => s + Math.max(0, r.current_balance || 0), 0),
    totalInventoryValue: (products || []).reduce((s, r) => s + ((r.current_stock || 0) * (r.purchase_price || 0)), 0),
    totalInventoryQty: (products || []).reduce((s, r) => s + (r.current_stock || 0), 0),
    totalCustomers: customers?.length ?? 0,
    totalSuppliers: suppliers?.length ?? 0,
    recentSales: recentSales ?? [],
    lowStock: lowStock ?? [],
    dayWiseData,
  }

  return NextResponse.json(stats)
}
