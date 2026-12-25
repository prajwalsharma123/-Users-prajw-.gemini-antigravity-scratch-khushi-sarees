import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('accounts')
    .select('id,code,name,type,opening_balance,current_balance')
    .order('code')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let totalDebit = 0
  let totalCredit = 0
  const rows = (data ?? []).map(acc => {
    const isDebitNormal = acc.type === 'asset' || acc.type === 'expense'
    const balance = Number(acc.current_balance ?? 0)
    const debit = isDebitNormal ? (balance >= 0 ? balance : 0) : (balance < 0 ? Math.abs(balance) : 0)
    const credit = !isDebitNormal ? (balance >= 0 ? balance : 0) : (balance < 0 ? Math.abs(balance) : 0)
    totalDebit += debit
    totalCredit += credit
    return { ...acc, debit, credit }
  })

  return NextResponse.json({
    accounts: rows,
    totalDebit: Number(totalDebit.toFixed(2)),
    totalCredit: Number(totalCredit.toFixed(2)),
  })
}
