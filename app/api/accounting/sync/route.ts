import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import {
  postJournalEntry,
  postSaleJournal,
  postPurchaseJournal,
  postExpenseJournal,
  postPaymentJournal,
  postSalaryJournal,
  postCashBankJournal,
  logAudit,
} from '@/lib/accounting'

export async function POST() {
  const supabase = await createClient()

  const [
    { data: accounts },
    { data: existingJE },
    { data: sales },
    { data: purchases },
    { data: expenses },
    { data: expCats },
    { data: payments },
    { data: salaries },
    { data: products },
    { data: banks },
    { data: cbEntries },
  ] = await Promise.all([
    supabase.from('accounts').select('*'),
    supabase.from('journal_entries').select('*'),
    supabase.from('sales').select('*, sale_items(*)').eq('is_return', false),
    supabase.from('purchases').select('*').eq('is_return', false),
    supabase.from('expenses').select('*'),
    supabase.from('expense_categories').select('*'),
    supabase.from('payments').select('*'),
    supabase.from('salary_records').select('*'),
    supabase.from('products').select('id,purchase_price'),
    supabase.from('bank_accounts').select('opening_balance'),
    supabase.from('cash_bank_entries').select('*'),
  ])

  for (const je of existingJE || []) {
    if (je.reference_type !== 'manual') {
      const { data: jlines } = await supabase.from('journal_lines').select('id').eq('journal_entry_id', je.id)
      for (const l of jlines || []) await supabase.from('journal_lines').delete().eq('id', l.id)
      await supabase.from('journal_entries').delete().eq('id', je.id)
    }
  }

  for (const acc of accounts || []) {
    await supabase.from('accounts').update({ current_balance: Number(acc.opening_balance || 0) }).eq('id', acc.id)
  }

  const prodCostMap = new Map((products || []).map(p => [p.id, Number(p.purchase_price || 0)]))
  const expCatMap = new Map((expCats || []).map(c => [c.id, c]))

  const bankOpenTotal = (banks || []).reduce((s, b) => s + Number(b.opening_balance || 0), 0)
  if (bankOpenTotal > 0) {
    await postJournalEntry({
      entryDate: new Date().toISOString().split('T')[0],
      referenceType: 'bank_opening',
      referenceId: 'bank-opening-sync',
      description: 'Opening Bank Balances',
      lines: [
        { accountCode: '1002', debit: bankOpenTotal },
        { accountCode: '3001', credit: bankOpenTotal },
      ],
    })
  }

  for (const s of sales || []) await postSaleJournal(s, s.sale_items || [], prodCostMap)
  for (const p of purchases || []) await postPurchaseJournal(p)
  for (const e of expenses || []) {
    const cat = expCatMap.get(e.category_id)
    await postExpenseJournal(e, cat?.name, cat?.account_code)
  }
  for (const p of payments || []) await postPaymentJournal(p)
  for (const sal of salaries || []) await postSalaryJournal(sal)
  for (const cb of cbEntries || []) await postCashBankJournal(cb)

  await logAudit({
    action: 'sync',
    tableName: 'journal_entries',
    summary: `Full ledger sync completed (${(sales || []).length} sales, ${(purchases || []).length} purchases, ${(expenses || []).length} expenses, ${(payments || []).length} payments)`,
  })

  return NextResponse.json({ success: true })
}
