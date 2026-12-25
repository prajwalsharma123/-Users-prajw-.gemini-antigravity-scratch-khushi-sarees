import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0]

  const [
    { data: sales },
    { data: purchases },
    { data: expenses },
    { data: payments },
  ] = await Promise.all([
    supabase.from('sales').select('id,invoice_number,total_amount,payment_method,payment_status,customers(name)').eq('sale_date', date),
    supabase.from('purchases').select('id,bill_number,total_amount,payment_method,payment_status,suppliers(name)').eq('purchase_date', date),
    supabase.from('expenses').select('id,amount,payment_method,description,expense_categories(name)').eq('expense_date', date),
    supabase.from('payments').select('id,amount,payment_type,payment_method,notes,customers(name),suppliers(name)').eq('payment_date', date),
  ])

  return NextResponse.json({ date, sales: sales ?? [], purchases: purchases ?? [], expenses: expenses ?? [], payments: payments ?? [] })
}
