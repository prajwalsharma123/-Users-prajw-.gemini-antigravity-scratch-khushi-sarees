import { createClient } from '@/lib/supabase/server'
import { NextResponse, NextRequest } from 'next/server'
import { postCashBankJournal, removeJournalByReference, logAudit } from '@/lib/accounting'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const date = searchParams.get('date') || ''

  const [
    { data: banks },
    { data: entries },
    { data: sales },
    { data: purchases },
    { data: expenses },
    { data: payments },
    { data: salaries },
  ] = await Promise.all([
    supabase.from('bank_accounts').select('*').order('created_at', { ascending: false }),
    supabase.from('cash_bank_entries').select('*, bank_accounts(bank_name, account_number)').order('entry_date', { ascending: false }),
    supabase.from('sales').select('sale_date,paid_amount,payment_method,is_return').eq('is_return', false),
    supabase.from('purchases').select('purchase_date,paid_amount,payment_method,is_return').eq('is_return', false),
    supabase.from('expenses').select('expense_date,amount,payment_method'),
    supabase.from('payments').select('payment_date,amount,payment_type,payment_method'),
    supabase.from('salary_records').select('payment_date,paid_amount,payment_method'),
  ])

  const filterDate = (d?: string) => !date || d === date

  const sumByMethod = (method: 'cash' | 'upi' | 'bank') => {
    const salesIn = (sales || [])
      .filter(r => filterDate(r.sale_date) && r.payment_method === method)
      .reduce((s, r) => s + Number(r.paid_amount || 0), 0)
    const payIn = (payments || [])
      .filter(r => filterDate(r.payment_date) && r.payment_type === 'received' && r.payment_method === method)
      .reduce((s, r) => s + Number(r.amount || 0), 0)

    const purOut = (purchases || [])
      .filter(r => filterDate(r.purchase_date) && r.payment_method === method)
      .reduce((s, r) => s + Number(r.paid_amount || 0), 0)
    const expOut = (expenses || [])
      .filter(r => filterDate(r.expense_date) && r.payment_method === method)
      .reduce((s, r) => s + Number(r.amount || 0), 0)
    const payOut = (payments || [])
      .filter(r => filterDate(r.payment_date) && r.payment_type === 'paid' && r.payment_method === method)
      .reduce((s, r) => s + Number(r.amount || 0), 0)
    const salOut = (salaries || [])
      .filter(r => filterDate(r.payment_date) && r.payment_method === method)
      .reduce((s, r) => s + Number(r.paid_amount || 0), 0)

    const inflow = salesIn + payIn
    const outflow = purOut + expOut + payOut + salOut
    return { salesIn, payIn, purOut, expOut, payOut, salOut, inflow, outflow, net: inflow - outflow }
  }

  const cash = sumByMethod('cash')
  const upi = sumByMethod('upi')
  const bank = sumByMethod('bank')

  const filteredEntries = (entries || []).filter(e => filterDate(e.entry_date))
  const cashOpeningAdj = filteredEntries
    .filter(e => e.entry_type === 'cash_opening' || e.entry_type === 'adjustment')
    .reduce((s, e) => s + Number(e.amount || 0), 0)
  const depositedToBank = filteredEntries
    .filter(e => e.entry_type === 'deposit_to_bank')
    .reduce((s, e) => s + Number(e.amount || 0), 0)
  const withdrawnFromBank = filteredEntries
    .filter(e => e.entry_type === 'withdraw_from_bank')
    .reduce((s, e) => s + Number(e.amount || 0), 0)

  const bankOpeningTotal = date ? 0 : (banks || []).reduce((s, b) => s + Number(b.opening_balance || 0), 0)

  const shopCashBalance = cashOpeningAdj + cash.net - depositedToBank + withdrawnFromBank
  const bankAndUpiBalance = bankOpeningTotal + upi.net + bank.net + depositedToBank - withdrawnFromBank
  const combinedTotal = shopCashBalance + bankAndUpiBalance

  return NextResponse.json({
    date: date || 'all',
    banks: banks || [],
    entries: filteredEntries,
    breakdown: { cash, upi, bank },
    transfers: { cashOpeningAdj, depositedToBank, withdrawnFromBank, bankOpeningTotal },
    summary: {
      shopCashBalance,
      upiNet: upi.net,
      bankNet: bank.net,
      bankOpeningTotal,
      bankAndUpiBalance,
      combinedTotal,
    },
  })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { data, error } = await supabase
    .from('cash_bank_entries')
    .insert({
      entry_date: body.entry_date || new Date().toISOString().split('T')[0],
      entry_type: body.entry_type,
      bank_account_id: body.bank_account_id || null,
      amount: Number(body.amount) || 0,
      notes: body.notes || '',
    })
    .select('*, bank_accounts(bank_name, account_number)')
    .single()
  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed to save entry' }, { status: 500 })

  await postCashBankJournal(data)
  await logAudit({ action: 'create', tableName: 'cash_bank_entries', recordId: data.id, summary: `${data.entry_type} ₹${data.amount}` })

  return NextResponse.json(data)
}

export async function PUT(req: NextRequest) {
  const supabase = await createClient()
  const body = await req.json()
  const { id, entry_date, entry_type, bank_account_id, amount, notes } = body
  if (!id) return NextResponse.json({ error: 'Entry ID required' }, { status: 400 })
  const { data, error } = await supabase
    .from('cash_bank_entries')
    .update({
      entry_date,
      entry_type,
      bank_account_id: bank_account_id || null,
      amount: Number(amount) || 0,
      notes: notes || '',
    })
    .eq('id', id)
    .select('*, bank_accounts(bank_name, account_number)')
    .single()
  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed to update entry' }, { status: 500 })

  await removeJournalByReference('cash_bank', id)
  await postCashBankJournal(data)
  await logAudit({ action: 'update', tableName: 'cash_bank_entries', recordId: id, summary: `Updated ${data.entry_type} ₹${data.amount}` })

  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Entry ID required' }, { status: 400 })
  const { error } = await supabase.from('cash_bank_entries').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await removeJournalByReference('cash_bank', id)
  await logAudit({ action: 'delete', tableName: 'cash_bank_entries', recordId: id, summary: `Deleted cash/bank entry ${id}` })

  return NextResponse.json({ success: true })
}
