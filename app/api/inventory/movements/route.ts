import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const product_id = searchParams.get('product_id')

  let query = supabase
    .from('inventory_movements')
    .select('*, products(name, sku)')
    .order('created_at', { ascending: false })
    .limit(500)

  if (product_id) query = query.eq('product_id', product_id)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { product_id, movement_type, quantity, notes } = body

  // Fetch current stock
  const { data: product, error: prodError } = await supabase
    .from('products')
    .select('current_stock, name')
    .eq('id', product_id)
    .single()

  if (prodError || !product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 })
  }

  const delta = movement_type === 'adjustment_in' || movement_type === 'purchase'
    ? Math.abs(quantity)
    : -Math.abs(quantity)

  const new_stock = product.current_stock + delta
  if (new_stock < 0) {
    return NextResponse.json({ error: 'Insufficient stock' }, { status: 400 })
  }

  await supabase.from('products').update({ current_stock: new_stock }).eq('id', product_id)

  const { data, error } = await supabase
    .from('inventory_movements')
    .insert({
      product_id,
      movement_type,
      quantity: Math.abs(quantity),
      reference_type: 'manual_adjustment',
      notes,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ...data, new_stock })
}
