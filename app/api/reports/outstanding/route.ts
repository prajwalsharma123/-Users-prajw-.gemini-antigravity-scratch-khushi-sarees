import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const [{ data: customers }, { data: suppliers }] = await Promise.all([
    supabase.from('customers').select('id,name,phone,city,current_balance').gt('current_balance', 0).order('name'),
    supabase.from('suppliers').select('id,name,phone,city,current_balance').gt('current_balance', 0).order('name'),
  ])

  const totalCustomer = customers?.reduce((s, r) => s + (r.current_balance || 0), 0) ?? 0
  const totalSupplier = suppliers?.reduce((s, r) => s + (r.current_balance || 0), 0) ?? 0

  return NextResponse.json({ customers: customers ?? [], suppliers: suppliers ?? [], totalCustomer, totalSupplier })
}
