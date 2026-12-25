import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from') || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  const to = searchParams.get('to') || new Date().toISOString().split('T')[0]

  const [{ data: sales }, { data: purchases }, { data: expenses }] = await Promise.all([
    supabase.from('sales').select('total_amount,discount_amount').gte('sale_date', from).lte('sale_date', to).eq('is_return', false),
    supabase.from('purchases').select('total_amount').gte('purchase_date', from).lte('purchase_date', to).eq('is_return', false),
    supabase.from('expenses').select('amount, expense_categories(name)').gte('expense_date', from).lte('expense_date', to),
  ])

  const totalSales = sales?.reduce((s, r) => s + (r.total_amount || 0), 0) ?? 0
  const totalPurchases = purchases?.reduce((s, r) => s + (r.total_amount || 0), 0) ?? 0
  const totalExpenses = expenses?.reduce((s, r) => s + (r.amount || 0), 0) ?? 0
  const grossProfit = totalSales - totalPurchases
  const netProfit = grossProfit - totalExpenses

  const expensesByCategory: Record<string, number> = {}
  expenses?.forEach(e => {
    const ec = e.expense_categories as unknown as { name: string } | { name: string }[] | null
    const cat = (Array.isArray(ec) ? ec[0]?.name : ec?.name) || 'Other'
    expensesByCategory[cat] = (expensesByCategory[cat] || 0) + e.amount
  })

  return NextResponse.json({ totalSales, totalPurchases, totalExpenses, grossProfit, netProfit, expensesByCategory, from, to })
}
