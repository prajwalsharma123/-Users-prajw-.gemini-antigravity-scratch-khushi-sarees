import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const [supplierRes, purchasesRes, paymentsRes] = await Promise.all([
    supabase.from('suppliers').select('*').eq('id', id).single(),
    supabase.from('purchases')
      .select('*, purchase_items(*)')
      .eq('supplier_id', id)
      .order('purchase_date', { ascending: false }),
    supabase.from('payments')
      .select('*')
      .eq('supplier_id', id)
      .order('payment_date', { ascending: false }),
  ])

  if (supplierRes.error) return NextResponse.json({ error: supplierRes.error.message }, { status: 500 })

  return NextResponse.json({
    supplier: supplierRes.data,
    purchases: purchasesRes.data || [],
    payments: paymentsRes.data || [],
  })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const body = await req.json()
  const { data, error } = await supabase.from('suppliers').update(body).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { error } = await supabase.from('suppliers').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
