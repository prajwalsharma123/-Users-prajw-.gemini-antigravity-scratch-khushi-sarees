import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { removeJournalByReference, logAudit } from '@/lib/accounting'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: payment } = await supabase.from('payments').select('*').eq('id', id).single()
  if (!payment) return NextResponse.json({ error: 'Payment not found' }, { status: 404 })

  // Reverse customer/supplier balance
  if (payment.payment_type === 'received' && payment.customer_id) {
    const { data: cust } = await supabase.from('customers').select('current_balance').eq('id', payment.customer_id).single()
    if (cust) {
      await supabase.from('customers').update({
        current_balance: (cust.current_balance || 0) + Number(payment.amount || 0),
      }).eq('id', payment.customer_id)
    }
  }
  if (payment.payment_type === 'paid' && payment.supplier_id) {
    const { data: sup } = await supabase.from('suppliers').select('current_balance').eq('id', payment.supplier_id).single()
    if (sup) {
      await supabase.from('suppliers').update({
        current_balance: (sup.current_balance || 0) + Number(payment.amount || 0),
      }).eq('id', payment.supplier_id)
    }
  }

  const { error } = await supabase.from('payments').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await removeJournalByReference('payment', id)
  await logAudit({ action: 'delete', tableName: 'payments', recordId: id, summary: `Deleted ${payment.payment_type} payment ₹${payment.amount}` })

  return NextResponse.json({ success: true })
}
