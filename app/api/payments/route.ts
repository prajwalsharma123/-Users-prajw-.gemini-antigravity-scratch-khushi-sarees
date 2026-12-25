import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postPaymentJournal, logAudit } from '@/lib/accounting'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('payments')
    .select('*, customers(name), suppliers(name)')
    .order('payment_date', { ascending: false })
    .limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { payment_type, customer_id, supplier_id, amount, payment_method, payment_date, notes, reference_id, reference_type } = body

  const { data, error } = await supabase.from('payments').insert({
    payment_date: payment_date || new Date().toISOString().split('T')[0],
    payment_type,
    reference_type: reference_type || 'other',
    reference_id: reference_id || null,
    customer_id: customer_id || null,
    supplier_id: supplier_id || null,
    amount,
    payment_method,
    notes,
  }).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Update customer/supplier balance
  if (payment_type === 'received' && customer_id) {
    const { data: cust } = await supabase.from('customers').select('current_balance').eq('id', customer_id).single()
    if (cust) await supabase.from('customers').update({ current_balance: Math.max(0, (cust.current_balance || 0) - amount) }).eq('id', customer_id)
  }
  if (payment_type === 'paid' && supplier_id) {
    const { data: sup } = await supabase.from('suppliers').select('current_balance').eq('id', supplier_id).single()
    if (sup) await supabase.from('suppliers').update({ current_balance: Math.max(0, (sup.current_balance || 0) - amount) }).eq('id', supplier_id)
  }

  await postPaymentJournal(data)
  await logAudit({ action: 'create', tableName: 'payments', recordId: data.id, summary: `${payment_type} payment ₹${amount} via ${payment_method || 'cash'}` })

  return NextResponse.json(data)
}
