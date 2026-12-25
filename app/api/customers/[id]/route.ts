import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const [customerRes, salesRes, paymentsRes] = await Promise.all([
    supabase.from('customers').select('*').eq('id', id).single(),
    supabase.from('sales')
      .select('*, sale_items(*)')
      .eq('customer_id', id)
      .order('sale_date', { ascending: false }),
    supabase.from('payments')
      .select('*')
      .eq('customer_id', id)
      .order('payment_date', { ascending: false }),
  ])

  if (customerRes.error) return NextResponse.json({ error: customerRes.error.message }, { status: 500 })

  return NextResponse.json({
    customer: customerRes.data,
    sales: salesRes.data || [],
    payments: paymentsRes.data || [],
  })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const body = await req.json()
  const { data, error } = await supabase.from('customers').update(body).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { error } = await supabase.from('customers').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
