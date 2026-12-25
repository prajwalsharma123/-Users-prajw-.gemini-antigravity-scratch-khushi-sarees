import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('bank_accounts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { data, error } = await supabase
    .from('bank_accounts')
    .insert({
      bank_name: body.bank_name,
      account_holder: body.account_holder || 'KHUSHI SAREES',
      account_number: body.account_number || '',
      ifsc: body.ifsc || '',
      upi_id: body.upi_id || '',
      opening_balance: Number(body.opening_balance) || 0,
      is_default: Boolean(body.is_default),
    })
    .select()
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
