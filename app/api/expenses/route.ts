import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postExpenseJournal, logAudit } from '@/lib/accounting'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  let query = supabase.from('expenses')
    .select('*, expense_categories(name)')
    .order('expense_date', { ascending: false })
  if (from) query = query.gte('expense_date', from)
  if (to) query = query.lte('expense_date', to)

  const { data, error } = await query.limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { data, error } = await supabase.from('expenses').insert(body).select('*, expense_categories(name, account_code)').single()
  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed to save expense' }, { status: 500 })

  const ec = data.expense_categories as any
  await postExpenseJournal(data, ec?.name, ec?.account_code)
  await logAudit({
    action: 'create',
    tableName: 'expenses',
    recordId: data.id,
    summary: `Recorded Expense ${ec?.name || ''} (Rs.${Number(data.amount || 0).toFixed(2)}, ${data.payment_method})`,
  })

  return NextResponse.json(data)
}
