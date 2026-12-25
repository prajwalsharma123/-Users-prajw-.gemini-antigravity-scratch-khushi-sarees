import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from') || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  const to = searchParams.get('to') || new Date().toISOString().split('T')[0]

  const { data, error } = await supabase
    .from('sales')
    .select('id,invoice_number,sale_date,total_amount,paid_amount,outstanding_amount,payment_status,customers(name,phone)')
    .gte('sale_date', from)
    .lte('sale_date', to)
    .eq('is_return', false)
    .order('sale_date', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const totalSales = data?.reduce((s, r) => s + (r.total_amount || 0), 0) ?? 0
  const totalPaid = data?.reduce((s, r) => s + (r.paid_amount || 0), 0) ?? 0
  const totalOutstanding = data?.reduce((s, r) => s + (r.outstanding_amount || 0), 0) ?? 0

  return NextResponse.json({ sales: data ?? [], totalSales, totalPaid, totalOutstanding, from, to })
}
