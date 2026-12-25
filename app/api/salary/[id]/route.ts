import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { removeJournalByReference, logAudit } from '@/lib/accounting'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { error } = await supabase.from('salary_records').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await removeJournalByReference('salary', id)
  await logAudit({ action: 'delete', tableName: 'salary_records', recordId: id, summary: `Deleted salary record ${id}` })

  return NextResponse.json({ success: true })
}
