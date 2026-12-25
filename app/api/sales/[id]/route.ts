import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postSaleJournal, removeJournalByReference, logAudit } from '@/lib/accounting'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('sales')
    .select('*, customers(name, phone, address, city, gstin), sale_items(*)')
    .eq('id', id)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 404 })
  return NextResponse.json(data)
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const body = await req.json()

  const { data: oldSale } = await supabase.from('sales').select('*').eq('id', id).single()
  if (!oldSale) return NextResponse.json({ error: 'Sale not found' }, { status: 404 })

  const discount_amount = body.discount_amount !== undefined ? Number(body.discount_amount) : Number(oldSale.discount_amount || 0)
  const gst_amount = body.gst_amount !== undefined ? Number(body.gst_amount) : Number(oldSale.gst_amount || 0)
  const subtotal = Number(oldSale.subtotal || 0)
  const total_amount = Math.max(0, subtotal - discount_amount + gst_amount)
  const paid_amount = body.paid_amount !== undefined ? Number(body.paid_amount) : Number(oldSale.paid_amount || 0)
  const outstanding_amount = Math.max(0, total_amount - paid_amount)
  const payment_method = body.payment_method || oldSale.payment_method
  const payment_status = paid_amount >= total_amount ? 'paid' : paid_amount > 0 ? 'partial' : 'credit'

  const { data: updated, error } = await supabase
    .from('sales')
    .update({
      sale_date: body.sale_date || oldSale.sale_date,
      customer_id: body.customer_id !== undefined ? (body.customer_id || null) : oldSale.customer_id,
      discount_amount,
      gst_amount,
      total_amount,
      paid_amount,
      outstanding_amount,
      payment_method,
      payment_status,
      notes: body.notes !== undefined ? body.notes : oldSale.notes,
    })
    .eq('id', id)
    .select('*, customers(name, phone, address, city, gstin), sale_items(*)')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Re-post double-entry journal for edited sale
  await removeJournalByReference('sale', id)
  await postSaleJournal(updated, updated.sale_items || [])
  await logAudit({
    action: 'update',
    tableName: 'sales',
    recordId: id,
    summary: `Updated Sale ${updated.invoice_number} (Total Rs.${total_amount.toFixed(2)}, Paid Rs.${paid_amount.toFixed(2)})`,
  })

  // Adjust customer balance delta if customer is linked
  if (oldSale.customer_id) {
    const outDelta = outstanding_amount - Number(oldSale.outstanding_amount || 0)
    const totDelta = total_amount - Number(oldSale.total_amount || 0)
    const { data: cust } = await supabase.from('customers').select('current_balance,total_purchases').eq('id', oldSale.customer_id).single()
    if (cust) {
      await supabase.from('customers').update({
        current_balance: Math.max(0, Number(cust.current_balance || 0) + outDelta),
        total_purchases: Math.max(0, Number(cust.total_purchases || 0) + totDelta),
      }).eq('id', oldSale.customer_id)
    }
  }

  return NextResponse.json(updated)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()

  // Fetch the sale with items first for reversal
  const { data: sale, error: fetchError } = await supabase
    .from('sales')
    .select('*, sale_items(*)')
    .eq('id', id)
    .single()

  if (fetchError || !sale) return NextResponse.json({ error: 'Sale not found' }, { status: 404 })

  // Reverse stock deductions
  for (const item of sale.sale_items || []) {
    if (item.product_id) {
      const { data: prod } = await supabase
        .from('products')
        .select('current_stock')
        .eq('id', item.product_id)
        .single()
      if (prod) {
        await supabase
          .from('products')
          .update({ current_stock: prod.current_stock + item.quantity })
          .eq('id', item.product_id)
        await supabase.from('inventory_movements').insert({
          product_id: item.product_id,
          movement_type: 'sale_reversal',
          quantity: item.quantity,
          reference_id: id,
          reference_type: 'sale_reversal',
        })
      }
    }
  }

  // Reverse customer balance
  if (sale.customer_id && sale.outstanding_amount > 0) {
    const { data: cust } = await supabase
      .from('customers')
      .select('current_balance, total_purchases')
      .eq('id', sale.customer_id)
      .single()
    if (cust) {
      await supabase.from('customers').update({
        current_balance: Math.max(0, (cust.current_balance || 0) - sale.outstanding_amount),
        total_purchases: Math.max(0, (cust.total_purchases || 0) - sale.total_amount),
      }).eq('id', sale.customer_id)
    }
  }

  await removeJournalByReference('sale', id)
  await logAudit({
    action: 'delete',
    tableName: 'sales',
    recordId: id,
    summary: `Deleted & reversed Sale ${sale.invoice_number} (Rs.${Number(sale.total_amount || 0).toFixed(2)})`,
  })

  // Soft delete: mark as cancelled by updating a flag (or hard delete)
  const { error } = await supabase.from('sales').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
