import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postSalaryJournal, logAudit } from '@/lib/accounting'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('salary_records')
    .select('*, employees(name, designation, phone, joining_date)')
    .order('salary_month', { ascending: false })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const receiptNumber = body.receipt_number || `SAL-${Date.now().toString().slice(-6)}`
  const { data, error } = await supabase
    .from('salary_records')
    .insert({ ...body, receipt_number: receiptNumber })
    .select('*, employees(name, designation, phone, joining_date)')
    .single()
  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed to create salary record' }, { status: 500 })

  await postSalaryJournal(data)
  await logAudit({ action: 'create', tableName: 'salary_records', recordId: data.id, summary: `Salary ${data.salary_month} paid ₹${data.net_salary} (${receiptNumber})` })

  return NextResponse.json(data)
}
