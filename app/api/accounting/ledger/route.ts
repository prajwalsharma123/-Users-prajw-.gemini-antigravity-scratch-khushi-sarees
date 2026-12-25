import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const accountId = searchParams.get('account_id')

  const [{ data: accounts }, { data: entries }, { data: lines }] = await Promise.all([
    supabase.from('accounts').select('*').order('code'),
    supabase.from('journal_entries').select('*'),
    accountId
      ? supabase.from('journal_lines').select('*').eq('account_id', accountId)
      : supabase.from('journal_lines').select('*'),
  ])

  const entryMap = new Map((entries || []).map(e => [e.id, e]))
  const accMap = new Map((accounts || []).map(a => [a.id, a]))

  const rows = (lines || [])
    .map(l => {
      const je = entryMap.get(l.journal_entry_id)
      const acc = accMap.get(l.account_id)
      return {
        ...l,
        entry_date: je?.entry_date || '',
        entry_number: je?.entry_number || '',
        entry_description: je?.description || l.description || '',
        reference_type: je?.reference_type || '',
        account_code: acc?.code || '',
        account_name: acc?.name || '',
        account_type: acc?.type || '',
      }
    })
    .sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1))

  return NextResponse.json({ accounts: accounts || [], rows })
}
