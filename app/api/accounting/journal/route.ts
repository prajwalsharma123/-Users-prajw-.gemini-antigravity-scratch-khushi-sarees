import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postJournalEntry, removeJournalByReference, logAudit } from '@/lib/accounting'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  let query = supabase
    .from('journal_entries')
    .select('*')
    .order('entry_date', { ascending: false })

  if (from) query = query.gte('entry_date', from)
  if (to) query = query.lte('entry_date', to)

  const [{ data: entries, error }, { data: lines }, { data: accounts }] = await Promise.all([
    query.limit(200),
    supabase.from('journal_lines').select('*'),
    supabase.from('accounts').select('id,code,name,type'),
  ])

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const accMap = new Map((accounts || []).map(a => [a.id, a]))
  const linesByEntry: Record<string, any[]> = {}
  for (const l of lines || []) {
    const acc = accMap.get(l.account_id)
    if (!linesByEntry[l.journal_entry_id]) linesByEntry[l.journal_entry_id] = []
    linesByEntry[l.journal_entry_id].push({
      ...l,
      account_code: acc?.code || '',
      account_name: acc?.name || 'Unknown',
      account_type: acc?.type || '',
    })
  }

  const enriched = (entries || []).map(e => ({
    ...e,
    lines: linesByEntry[e.id] || [],
  }))

  return NextResponse.json(enriched)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { entry_date, description, lines } = body
    const je = await postJournalEntry({
      entryDate: entry_date || new Date().toISOString().split('T')[0],
      referenceType: 'manual',
      referenceId: `manual-${Date.now()}`,
      description: description || 'Manual Journal Entry',
      lines,
    })
    if (je) {
      await logAudit({ action: 'create', tableName: 'journal_entries', recordId: je.id, summary: description || 'Manual Journal Entry' })
    }
    return NextResponse.json(je)
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid journal entry' }, { status: 400 })
  }
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Journal entry id required' }, { status: 400 })

  const { data: entry } = await supabase.from('journal_entries').select('*').eq('id', id).single()
  if (!entry) return NextResponse.json({ error: 'Journal entry not found' }, { status: 404 })
  if (entry.reference_type !== 'manual') {
    return NextResponse.json({ error: 'Only manual journal entries can be deleted here; edit or delete the source transaction instead.' }, { status: 400 })
  }

  await removeJournalByReference('manual', entry.reference_id || entry.id)
  await logAudit({ action: 'delete', tableName: 'journal_entries', recordId: id, summary: `Deleted manual journal entry: ${entry.description || id}` })
  return NextResponse.json({ success: true })
}
