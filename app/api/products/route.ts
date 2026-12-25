import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const category = searchParams.get('category')
  const search = searchParams.get('search')

  let query = supabase
    .from('products')
    .select('*, categories(name)')
    .order('name', { ascending: true })

  if (category) query = query.eq('category_id', category)
  if (search) query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%,barcode.ilike.%${search}%`)

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()

  if (!body.sku) {
    const prefix = (body.name || 'PRD').replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase() || 'PRD'
    body.sku = `${prefix}-${Date.now().toString().slice(-6)}`
  }
  const barcode = (body.barcode || body.sku).trim()
  const mrp = Number(body.mrp) || Number(body.selling_price) || 0
  const discountPercent = Number(body.discount_percent) || 0
  const sellingPrice = body.selling_price !== undefined
    ? Number(body.selling_price)
    : Math.max(0, Number((mrp * (1 - discountPercent / 100)).toFixed(2)))

  const { data, error } = await supabase
    .from('products')
    .insert({
      sku: body.sku,
      barcode,
      name: body.name,
      category_id: body.category_id || null,
      fabric: body.fabric || null,
      design: body.design || null,
      color: body.color || null,
      description: body.description || null,
      purchase_price: Number(body.purchase_price) || 0,
      mrp,
      discount_percent: discountPercent,
      selling_price: sellingPrice,
      gst_rate: Number(body.gst_rate) || 0,
      opening_stock: Number(body.opening_stock) || 0,
      current_stock: Number(body.current_stock ?? body.opening_stock) || 0,
      min_stock_alert: Number(body.min_stock_alert ?? 5),
      unit: body.unit || 'PCS',
      is_active: body.is_active ?? true,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
