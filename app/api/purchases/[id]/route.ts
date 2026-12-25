import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { removeJournalByReference, logAudit } from '@/lib/accounting'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('purchases')
    .select('*, suppliers(name, phone, address, city, gstin), purchase_items(*)')
    .eq('id', id)
    .single()
  if (error || !data) return NextResponse.json({ error: error?.message || 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: purchase, error: fetchError } = await supabase
    .from('purchases')
    .select('*, purchase_items(*)')
    .eq('id', id)
    .single()

  if (fetchError || !purchase) {
    return NextResponse.json({ error: 'Purchase not found' }, { status: 404 })
  }

  // Reverse stock additions
  for (const item of purchase.purchase_items || []) {
    if (item.product_id) {
      const { data: prod } = await supabase
        .from('products')
        .select('current_stock')
        .eq('id', item.product_id)
        .single()
      if (prod) {
        await supabase
          .from('products')
          .update({ current_stock: Math.max(0, (prod.current_stock || 0) - Number(item.quantity)) })
          .eq('id', item.product_id)
      }
    }
  }

  // Reverse supplier balance
  if (purchase.supplier_id && purchase.outstanding_amount > 0) {
    const { data: sup } = await supabase
      .from('suppliers')
      .select('current_balance, total_purchases')
      .eq('id', purchase.supplier_id)
      .single()
    if (sup) {
      await supabase.from('suppliers').update({
        current_balance: Math.max(0, (sup.current_balance || 0) - purchase.outstanding_amount),
        total_purchases: Math.max(0, (sup.total_purchases || 0) - purchase.total_amount),
      }).eq('id', purchase.supplier_id)
    }
  }

  await removeJournalByReference('purchase', id)
  await logAudit({
    action: 'delete',
    tableName: 'purchases',
    recordId: id,
    summary: `Deleted Purchase ${purchase.bill_number || id.slice(0, 6)}`,
  })

  const { error } = await supabase.from('purchases').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
