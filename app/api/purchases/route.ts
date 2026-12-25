import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postPurchaseJournal, logAudit } from '@/lib/accounting'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('purchases')
    .select('*, suppliers(name, phone), purchase_items(*)')
    .order('purchase_date', { ascending: false })
    .limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { items, supplier_id, payment_method, paid_amount, notes, purchase_date, bill_number } = body

  const subtotal = items.reduce((s: number, i: any) => s + (Number(i.quantity) * Number(i.unit_price)), 0)
  const gst_amount = items.reduce((s: number, i: any) => s + (Number(i.gst_amount) || 0), 0)
  const total_amount = subtotal + gst_amount
  const outstanding_amount = Math.max(0, total_amount - (paid_amount || 0))
  const payment_status = (paid_amount || 0) >= total_amount ? 'paid' : (paid_amount || 0) > 0 ? 'partial' : 'credit'

  const { data: purchase, error } = await supabase.from('purchases').insert({
    bill_number: bill_number || `PUR-${Date.now().toString().slice(-5)}`,
    supplier_id: supplier_id || null,
    purchase_date: purchase_date || new Date().toISOString().split('T')[0],
    subtotal,
    gst_amount,
    total_amount,
    paid_amount: paid_amount || 0,
    outstanding_amount,
    payment_method,
    payment_status,
    notes,
  }).select().single()

  if (error || !purchase) return NextResponse.json({ error: error?.message || 'Failed to create purchase' }, { status: 500 })

  for (const item of items) {
    let productId = item.product_id || null

    // Auto-create product with SKU & barcode when adding a new product name directly in purchase
    if (!productId && item.product_name) {
      const prefix = String(item.product_name).replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase() || 'PRD'
      const autoCode = `${prefix}-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`
      const { data: newProd } = await supabase.from('products').insert({
        sku: autoCode,
        barcode: autoCode,
        name: item.product_name,
        purchase_price: Number(item.unit_price) || 0,
        mrp: Number(item.selling_price || item.unit_price) || 0,
        selling_price: Number(item.selling_price || item.unit_price) || 0,
        gst_rate: Number(item.gst_rate) || 0,
        opening_stock: 0,
        current_stock: 0,
        min_stock_alert: 5,
        unit: 'PCS',
        is_active: true,
      }).select().single()
      if (newProd) productId = newProd.id
    }

    await supabase.from('purchase_items').insert({
      purchase_id: purchase.id,
      product_id: productId,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      gst_rate: item.gst_rate || 0,
      gst_amount: item.gst_amount || 0,
      total_amount: item.total_amount,
    })

    if (productId) {
      const { data: prod } = await supabase.from('products').select('current_stock').eq('id', productId).single()
      if (prod) {
        await supabase.from('products').update({
          current_stock: (prod.current_stock || 0) + Number(item.quantity),
          purchase_price: Number(item.unit_price) || undefined,
        }).eq('id', productId)
        await supabase.from('inventory_movements').insert({
          product_id: productId,
          movement_type: 'purchase',
          quantity: Number(item.quantity),
          reference_id: purchase.id,
          reference_type: 'purchase',
        })
      }
    }
  }

  if (supplier_id && outstanding_amount > 0) {
    const { data: sup } = await supabase.from('suppliers').select('current_balance, total_purchases').eq('id', supplier_id).single()
    if (sup) {
      await supabase.from('suppliers').update({
        current_balance: (sup.current_balance || 0) + outstanding_amount,
        total_purchases: (sup.total_purchases || 0) + total_amount,
      }).eq('id', supplier_id)
    }
  }

  await postPurchaseJournal(purchase)
  await logAudit({
    action: 'create',
    tableName: 'purchases',
    recordId: purchase.id,
    summary: `Created Purchase ${purchase.bill_number} (Rs.${total_amount.toFixed(2)})`,
  })

  return NextResponse.json(purchase)
}
