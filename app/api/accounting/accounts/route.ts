import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('accounts')
    .select('*, account_groups(name, type)')
    .order('code')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Group by type
  const grouped: Record<string, typeof data> = {}
  for (const acc of data ?? []) {
    const type = acc.type as string
    if (!grouped[type]) grouped[type] = []
    grouped[type].push(acc)
  }
  return NextResponse.json({ accounts: data, grouped })
}
