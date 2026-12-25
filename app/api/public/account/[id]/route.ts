import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: customer, error }, { data: sales }, { data: payments }, { data: settings }] = await Promise.all([
    supabase
      .from('customers')
      .select('id, name, phone, address, city, opening_balance, current_balance, total_purchases, promised_payment_date')
      .eq('id', id)
      .single(),
    supabase
      .from('sales')
      .select('id, invoice_number, sale_date, total_amount, paid_amount, outstanding_amount, payment_method, payment_status, promised_payment_date')
      .eq('customer_id', id)
      .order('sale_date', { ascending: false }),
    supabase
      .from('payments')
      .select('id, payment_date, amount, payment_method, notes')
      .eq('customer_id', id)
      .order('payment_date', { ascending: false }),
    supabase
      .from('business_settings')
      .select('name, address, city, state, pincode, phone, gstin, motto')
      .limit(1)
      .single(),
  ])

  if (error || !customer) {
    return NextResponse.json({ error: 'Customer account not found' }, { status: 404 })
  }

  const salesList = Array.isArray(sales) ? sales : []
  const paymentsList = Array.isArray(payments) ? payments : []
  const totalBilled = salesList.reduce((s, x) => s + Number(x.total_amount || 0), 0) + Number(customer.opening_balance || 0)
  const paidOnBills = salesList.reduce((s, x) => s + Number(x.paid_amount || 0), 0)
  const extraPayments = paymentsList.reduce((s, x) => s + Number(x.amount || 0), 0)
  const totalPaid = paidOnBills + extraPayments
  const balanceDue = Number(customer.current_balance || 0)

  const billWithPromise = salesList.find(s => Number(s.outstanding_amount || 0) > 0 && s.promised_payment_date)
  const nextPromisedDate = customer.promised_payment_date || billWithPromise?.promised_payment_date || null

  return NextResponse.json({
    customer,
    sales: salesList,
    payments: paymentsList,
    settings,
    summary: { totalBilled, totalPaid, balanceDue, nextPromisedDate },
  })
}
