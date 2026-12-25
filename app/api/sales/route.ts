import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postSaleJournal, logAudit } from '@/lib/accounting'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const status = searchParams.get('status')

  let query = supabase
    .from('sales')
    .select('*, customers(name, phone), sale_items(*)')
    .order('sale_date', { ascending: false })

  if (from) query = query.gte('sale_date', from)
  if (to) query = query.lte('sale_date', to)
  if (status) query = query.eq('payment_status', status)

  const { data, error } = await query.limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { items, customer_id, payment_method, paid_amount, notes, discount_amount, gst_amount, sale_date, promised_payment_date } = body

  // Calculate totals accurately from line items
  const subtotal = items.reduce((s: number, i: any) => s + (Number(i.quantity) * Number(i.unit_price)), 0)
  const calcDiscount = discount_amount ?? items.reduce((s: number, i: any) => s + (Number(i.discount_amount) || 0), 0)
  const calcGst = gst_amount ?? items.reduce((s: number, i: any) => s + (Number(i.gst_amount) || 0), 0)
  const total_amount = Math.max(0, subtotal - calcDiscount + calcGst)
  const outstanding_amount = Math.max(0, total_amount - (paid_amount || 0))
  const payment_status = (paid_amount || 0) >= total_amount ? 'paid' : (paid_amount || 0) > 0 ? 'partial' : 'credit'

  // Generate invoice number
  const { count } = await supabase.from('sales').select('*', { count: 'exact', head: true })
  const invoice_number = `KS-${String((count || 0) + 1001).padStart(5, '0')}`

  const { data: sale, error } = await supabase.from('sales').insert({
    invoice_number,
    customer_id: customer_id || null,
    sale_date: sale_date || new Date().toISOString().split('T')[0],
    subtotal,
    discount_amount: discount_amount || 0,
    gst_amount: gst_amount || 0,
    total_amount,
    paid_amount: paid_amount || 0,
    outstanding_amount,
    payment_method,
    payment_status,
    promised_payment_date: promised_payment_date || null,
    notes,
  }).select().single()

  if (error || !sale) return NextResponse.json({ error: error?.message || 'Failed to create sale' }, { status: 500 })

  // Insert sale items and update stock
  for (const item of items) {
    await supabase.from('sale_items').insert({
      sale_id: sale.id,
      product_id: item.product_id || null,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      discount_percent: item.discount_percent || 0,
      discount_amount: item.discount_amount || 0,
      gst_rate: item.gst_rate || 0,
      gst_amount: item.gst_amount || 0,
      total_amount: item.total_amount,
    })

    // Deduct stock
    if (item.product_id) {
      const { data: prod } = await supabase.from('products').select('current_stock').eq('id', item.product_id).single()
      if (prod) {
        await supabase.from('products').update({ current_stock: Math.max(0, prod.current_stock - item.quantity) }).eq('id', item.product_id)
        await supabase.from('inventory_movements').insert({
          product_id: item.product_id,
          movement_type: 'sale',
          quantity: -item.quantity,
          reference_id: sale.id,
          reference_type: 'sale',
        })
      }
    }
  }

  // Update customer outstanding
  if (customer_id && outstanding_amount > 0) {
    const { data: cust } = await supabase.from('customers').select('current_balance, total_purchases').eq('id', customer_id).single()
    if (cust) {
      await supabase.from('customers').update({
        current_balance: (cust.current_balance || 0) + outstanding_amount,
        total_purchases: (cust.total_purchases || 0) + total_amount,
      }).eq('id', customer_id)
    }
  }

  await postSaleJournal(sale, items)
  await logAudit({
    action: 'create',
    tableName: 'sales',
    recordId: sale.id,
    summary: `Created Sale ${sale.invoice_number} (Rs.${total_amount.toFixed(2)}, ${payment_method})`,
  })

  return NextResponse.json(sale)
}
