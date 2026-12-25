import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(name)')
    .eq('id', id)
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 404 })
  return NextResponse.json(data)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const body = await req.json()

  const updateData: Record<string, unknown> = {
    sku: body.sku || null,
    barcode: body.barcode || body.sku || undefined,
    name: body.name,
    category_id: body.category_id || null,
    fabric: body.fabric || null,
    design: body.design || null,
    color: body.color || null,
    description: body.description || null,
    purchase_price: Number(body.purchase_price) || 0,
    mrp: Number(body.mrp) || Number(body.selling_price) || 0,
    discount_percent: Number(body.discount_percent) || 0,
    selling_price: Number(body.selling_price) || 0,
    gst_rate: Number(body.gst_rate) || 0,
    min_stock_alert: Number(body.min_stock_alert) || 5,
    unit: body.unit || 'PCS',
    is_active: body.is_active ?? true,
  }
  if (typeof body.current_stock === 'number') {
    updateData.current_stock = body.current_stock
  }

  const { data, error } = await supabase
    .from('products')
    .update(updateData)
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
