import { createLocalDb } from '@/lib/local-db'

export interface JournalLineInput {
  accountCode: string
  debit?: number
  credit?: number
  description?: string
}

const METHOD_ACCOUNT_CODE: Record<string, string> = {
  cash: '1001',
  bank: '1002',
  upi: '1003',
}

export function getMethodAccountCode(method?: string): string {
  return METHOD_ACCOUNT_CODE[(method || 'cash').toLowerCase()] || '1001'
}

export async function logAudit(params: {
  action: 'create' | 'update' | 'delete' | 'sync'
  tableName: string
  recordId?: string
  summary: string
}) {
  try {
    const db = createLocalDb()
    await db.from('audit_logs').insert({
      action: params.action,
      table_name: params.tableName,
      record_id: params.recordId || null,
      new_data: { summary: params.summary },
    })
  } catch {}
}

export async function postJournalEntry(params: {
  entryDate: string
  referenceType: string
  referenceId: string
  description: string
  lines: JournalLineInput[]
}) {
  const db = createLocalDb()

  const { data: existing } = await db
    .from('journal_entries')
    .select('id')
    .eq('reference_type', params.referenceType)
    .eq('reference_id', params.referenceId)

  if (existing && existing.length > 0) return existing[0]

  const cleanLines = params.lines.filter(l => (l.debit || 0) > 0.001 || (l.credit || 0) > 0.001)
  if (cleanLines.length === 0) return null

  const totalDebit = Number(cleanLines.reduce((s, l) => s + (Number(l.debit) || 0), 0).toFixed(2))
  const totalCredit = Number(cleanLines.reduce((s, l) => s + (Number(l.credit) || 0), 0).toFixed(2))

  if (Math.abs(totalDebit - totalCredit) > 0.05) {
    throw new Error(`Unbalanced journal entry: Debit ${totalDebit} != Credit ${totalCredit}`)
  }

  const { count } = await db.from('journal_entries').select('*', { count: 'exact', head: true })
  const entryNumber = `JE-${String((count || 0) + 1001).padStart(5, '0')}`

  const { data: accounts } = await db.from('accounts').select('*')
  const accByCode = new Map((accounts || []).map(a => [a.code, a]))

  const { data: je, error } = await db.from('journal_entries').insert({
    entry_date: params.entryDate,
    entry_number: entryNumber,
    reference_type: params.referenceType,
    reference_id: params.referenceId,
    description: params.description,
    total_debit: totalDebit,
    total_credit: totalCredit,
    is_posted: true,
  }).select().single()

  if (error || !je) return null

  for (const line of cleanLines) {
    const acc = accByCode.get(line.accountCode)
    if (!acc) continue
    const dr = Number((line.debit || 0).toFixed(2))
    const cr = Number((line.credit || 0).toFixed(2))

    await db.from('journal_lines').insert({
      journal_entry_id: je.id,
      account_id: acc.id,
      debit_amount: dr,
      credit_amount: cr,
      description: line.description || params.description,
    })

    const isDebitNormal = acc.type === 'asset' || acc.type === 'expense'
    const delta = isDebitNormal ? dr - cr : cr - dr
    const nextBal = Number(((Number(acc.current_balance) || 0) + delta).toFixed(2))
    acc.current_balance = nextBal
    await db.from('accounts').update({ current_balance: nextBal }).eq('id', acc.id)
  }

  return je
}

export async function removeJournalByReference(referenceType: string, referenceId: string) {
  const db = createLocalDb()
  const { data: entries } = await db
    .from('journal_entries')
    .select('*')
    .eq('reference_type', referenceType)
    .eq('reference_id', referenceId)

  if (!entries || entries.length === 0) return

  const { data: accounts } = await db.from('accounts').select('*')
  const accById = new Map((accounts || []).map(a => [a.id, a]))

  for (const je of entries) {
    const { data: lines } = await db.from('journal_lines').select('*').eq('journal_entry_id', je.id)
    for (const line of lines || []) {
      const acc = accById.get(line.account_id)
      if (acc) {
        const isDebitNormal = acc.type === 'asset' || acc.type === 'expense'
        const dr = Number(line.debit_amount || 0)
        const cr = Number(line.credit_amount || 0)
        const delta = isDebitNormal ? dr - cr : cr - dr
        const nextBal = Number(((Number(acc.current_balance) || 0) - delta).toFixed(2))
        acc.current_balance = nextBal
        await db.from('accounts').update({ current_balance: nextBal }).eq('id', acc.id)
      }
      await db.from('journal_lines').delete().eq('id', line.id)
    }
    await db.from('journal_entries').delete().eq('id', je.id)
  }
}

export async function postSaleJournal(sale: any, items: any[], prodCostMap?: Map<string, number>) {
  const db = createLocalDb()
  let costMap = prodCostMap
  if (!costMap) {
    const { data: prods } = await db.from('products').select('id,purchase_price')
    costMap = new Map((prods || []).map(p => [p.id, Number(p.purchase_price || 0)]))
  }

  const netSales = Math.max(0, Number(sale.subtotal || 0) - Number(sale.discount_amount || 0))
  const gst = Number(sale.gst_amount || 0)
  const paid = Number(sale.paid_amount || 0)
  const due = Math.max(0, Number(sale.total_amount || 0) - paid)
  const cogs = (items || []).reduce((sum: number, it: any) => {
    return sum + (costMap!.get(it.product_id) || 0) * Number(it.quantity || 0)
  }, 0)

  const lines: JournalLineInput[] = [
    { accountCode: getMethodAccountCode(sale.payment_method), debit: paid },
    { accountCode: '1100', debit: due },
    { accountCode: '4001', credit: netSales },
    { accountCode: '2100', credit: gst },
  ]
  if (cogs > 0) {
    lines.push({ accountCode: '5001', debit: cogs })
    lines.push({ accountCode: '1200', credit: cogs })
  }
  return postJournalEntry({
    entryDate: sale.sale_date,
    referenceType: 'sale',
    referenceId: sale.id,
    description: `Sale Invoice ${sale.invoice_number}`,
    lines,
  })
}

export async function postPurchaseJournal(purchase: any) {
  const paid = Number(purchase.paid_amount || 0)
  const due = Math.max(0, Number(purchase.total_amount || 0) - paid)
  return postJournalEntry({
    entryDate: purchase.purchase_date,
    referenceType: 'purchase',
    referenceId: purchase.id,
    description: `Purchase Bill ${purchase.bill_number || String(purchase.id).slice(0, 6)}`,
    lines: [
      { accountCode: '1200', debit: Number(purchase.subtotal || 0) },
      { accountCode: '2200', debit: Number(purchase.gst_amount || 0) },
      { accountCode: getMethodAccountCode(purchase.payment_method), credit: paid },
      { accountCode: '2001', credit: due },
    ],
  })
}

export async function postExpenseJournal(expense: any, catName?: string, accountCode?: string) {
  const amt = Number(expense.amount || 0)
  if (amt <= 0) return null
  return postJournalEntry({
    entryDate: expense.expense_date,
    referenceType: 'expense',
    referenceId: expense.id,
    description: `Expense: ${catName || 'Shop Expense'}${expense.description ? ` - ${expense.description}` : ''}`,
    lines: [
      { accountCode: accountCode || '5206', debit: amt },
      { accountCode: getMethodAccountCode(expense.payment_method), credit: amt },
    ],
  })
}

export async function postPaymentJournal(payment: any) {
  const amt = Number(payment.amount || 0)
  if (amt <= 0) return null
  if (payment.payment_type === 'received') {
    return postJournalEntry({
      entryDate: payment.payment_date,
      referenceType: 'payment',
      referenceId: payment.id,
      description: `Customer Payment Received (${payment.payment_method})`,
      lines: [
        { accountCode: getMethodAccountCode(payment.payment_method), debit: amt },
        { accountCode: '1100', credit: amt },
      ],
    })
  }
  return postJournalEntry({
    entryDate: payment.payment_date,
    referenceType: 'payment',
    referenceId: payment.id,
    description: `Supplier Payment Paid (${payment.payment_method})`,
    lines: [
      { accountCode: '2001', debit: amt },
      { accountCode: getMethodAccountCode(payment.payment_method), credit: amt },
    ],
  })
}

export async function postSalaryJournal(sal: any) {
  const paid = Number(sal.paid_amount || 0)
  if (paid <= 0) return null
  return postJournalEntry({
    entryDate: sal.payment_date || sal.salary_month,
    referenceType: 'salary',
    referenceId: sal.id,
    description: `Salary Paid (${sal.receipt_number || ''})`,
    lines: [
      { accountCode: '5202', debit: paid },
      { accountCode: getMethodAccountCode(sal.payment_method), credit: paid },
    ],
  })
}

export async function postCashBankJournal(cb: any) {
  const amt = Number(cb.amount || 0)
  if (amt === 0) return null
  if (cb.entry_type === 'deposit_to_bank') {
    return postJournalEntry({
      entryDate: cb.entry_date,
      referenceType: 'cash_bank',
      referenceId: cb.id,
      description: cb.notes || 'Cash Deposited to Bank',
      lines: [
        { accountCode: '1002', debit: Math.abs(amt) },
        { accountCode: '1001', credit: Math.abs(amt) },
      ],
    })
  }
  if (cb.entry_type === 'withdraw_from_bank') {
    return postJournalEntry({
      entryDate: cb.entry_date,
      referenceType: 'cash_bank',
      referenceId: cb.id,
      description: cb.notes || 'Cash Withdrawn from Bank',
      lines: [
        { accountCode: '1001', debit: Math.abs(amt) },
        { accountCode: '1002', credit: Math.abs(amt) },
      ],
    })
  }
  if (cb.entry_type === 'cash_opening' || cb.entry_type === 'adjustment') {
    return postJournalEntry({
      entryDate: cb.entry_date,
      referenceType: 'cash_bank',
      referenceId: cb.id,
      description: cb.notes || `Shop Cash Adjustment (${amt >= 0 ? '+' : '-'})`,
      lines: amt > 0
        ? [{ accountCode: '1001', debit: amt }, { accountCode: '3001', credit: amt }]
        : [{ accountCode: '3001', debit: Math.abs(amt) }, { accountCode: '1001', credit: Math.abs(amt) }],
    })
  }
  return null
}
