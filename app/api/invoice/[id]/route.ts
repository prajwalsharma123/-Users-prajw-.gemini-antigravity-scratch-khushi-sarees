import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: sale } = await supabase
    .from('sales')
    .select('*, customers(*), sale_items(*)')
    .eq('id', id)
    .single()

  const { data: settings } = await supabase.from('business_settings').select('*').single()

  return NextResponse.json({ sale, settings })
}
