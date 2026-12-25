import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { removeJournalByReference, logAudit } from '@/lib/accounting'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  await removeJournalByReference('expense', id)
  await logAudit({ action: 'delete', tableName: 'expenses', recordId: id, summary: 'Deleted expense entry' })
  const { error } = await supabase.from('expenses').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
