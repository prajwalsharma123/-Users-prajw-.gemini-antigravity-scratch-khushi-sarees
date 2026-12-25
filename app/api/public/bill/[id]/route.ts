import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: sale, error }, { data: settings }] = await Promise.all([
    supabase
      .from('sales')
      .select('*, customers(id, name, phone, address), sale_items(*)')
      .eq('id', id)
      .single(),
    supabase.from('business_settings').select('name, address, city, state, pincode, phone, gstin, motto').limit(1).single(),
  ])

  if (error || !sale) {
    return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  }

  let customerBills: any[] = []
  if (sale.customer_id) {
    const { data: allBills } = await supabase
      .from('sales')
      .select('id, invoice_number, sale_date, total_amount, paid_amount, outstanding_amount, payment_status, payment_method')
      .eq('customer_id', sale.customer_id)
      .order('sale_date', { ascending: false })
    customerBills = Array.isArray(allBills) ? allBills : []
  } else {
    customerBills = [{
      id: sale.id,
      invoice_number: sale.invoice_number,
      sale_date: sale.sale_date,
      total_amount: sale.total_amount,
      paid_amount: sale.paid_amount,
      outstanding_amount: sale.outstanding_amount,
      payment_status: sale.payment_status,
      payment_method: sale.payment_method,
    }]
  }

  return NextResponse.json({ sale, customerBills, settings })
}
