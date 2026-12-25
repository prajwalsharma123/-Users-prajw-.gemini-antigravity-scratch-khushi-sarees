import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { get, put } from '@vercel/blob'

type Row = Record<string, any>
type DBData = Record<string, Row[]>

const SEED_DB_FILE = path.join(process.cwd(), 'data', 'erp-db.json')
const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL ? '/tmp/khushi-sarees-data' : path.join(process.cwd(), 'data'))
const DB_FILE = path.join(DATA_DIR, 'erp-db.json')

const RELATIONS: Record<string, Record<string, { table: string; localKey: string; foreignKey: string; many?: boolean }>> = {
  sales: {
    customers: { table: 'customers', localKey: 'customer_id', foreignKey: 'id' },
    sale_items: { table: 'sale_items', localKey: 'id', foreignKey: 'sale_id', many: true },
  },
  purchases: {
    suppliers: { table: 'suppliers', localKey: 'supplier_id', foreignKey: 'id' },
    purchase_items: { table: 'purchase_items', localKey: 'id', foreignKey: 'purchase_id', many: true },
  },
  products: {
    categories: { table: 'categories', localKey: 'category_id', foreignKey: 'id' },
  },
  expenses: {
    expense_categories: { table: 'expense_categories', localKey: 'category_id', foreignKey: 'id' },
  },
  payments: {
    customers: { table: 'customers', localKey: 'customer_id', foreignKey: 'id' },
    suppliers: { table: 'suppliers', localKey: 'supplier_id', foreignKey: 'id' },
  },
  accounts: {
    account_groups: { table: 'account_groups', localKey: 'group_id', foreignKey: 'id' },
  },
  salary_records: {
    employees: { table: 'employees', localKey: 'employee_id', foreignKey: 'id' },
  },
  inventory_movements: {
    products: { table: 'products', localKey: 'product_id', foreignKey: 'id' },
  },
  cash_bank_entries: {
    bank_accounts: { table: 'bank_accounts', localKey: 'bank_account_id', foreignKey: 'id' },
  },
}

function createInitialDB(): DBData {
  const now = new Date().toISOString()
  const groupIds: Record<string, string> = {}
  const accountGroups = [
    ['Cash & Bank', 'asset'],
    ['Accounts Receivable', 'asset'],
    ['Inventory', 'asset'],
    ['Fixed Assets', 'asset'],
    ['Accounts Payable', 'liability'],
    ['Loans', 'liability'],
    ['Tax Liabilities', 'liability'],
    ['Capital', 'equity'],
    ['Retained Earnings', 'equity'],
    ['Sales Revenue', 'income'],
    ['Other Income', 'income'],
    ['Cost of Goods Sold', 'expense'],
    ['Operating Expenses', 'expense'],
    ['Salary Expenses', 'expense'],
  ].map(([name, type]) => {
    const id = crypto.randomUUID()
    groupIds[name] = id
    return { id, name, type, created_at: now }
  })

  const systemAccounts = [
    ['1001', 'Cash Account', 'asset', 'Cash & Bank'],
    ['1002', 'Bank Account', 'asset', 'Cash & Bank'],
    ['1003', 'UPI Account', 'asset', 'Cash & Bank'],
    ['1100', 'Accounts Receivable', 'asset', 'Accounts Receivable'],
    ['1200', 'Inventory Account', 'asset', 'Inventory'],
    ['2001', 'Accounts Payable', 'liability', 'Accounts Payable'],
    ['2100', 'Output GST Payable', 'liability', 'Tax Liabilities'],
    ['2200', 'Input GST Credit', 'asset', 'Tax Liabilities'],
    ['3001', 'Capital Account', 'equity', 'Capital'],
    ['4001', 'Sales Revenue', 'income', 'Sales Revenue'],
    ['4002', 'Sales Returns', 'income', 'Sales Revenue'],
    ['5001', 'Cost of Goods Sold', 'expense', 'Cost of Goods Sold'],
    ['5100', 'Purchase Account', 'expense', 'Cost of Goods Sold'],
    ['5200', 'Rent Expense', 'expense', 'Operating Expenses'],
    ['5201', 'Electricity Expense', 'expense', 'Operating Expenses'],
    ['5202', 'Salary Expense', 'expense', 'Salary Expenses'],
    ['5203', 'Transportation Expense', 'expense', 'Operating Expenses'],
    ['5204', 'Packaging Expense', 'expense', 'Operating Expenses'],
    ['5205', 'Maintenance Expense', 'expense', 'Operating Expenses'],
    ['5206', 'Miscellaneous Expense', 'expense', 'Operating Expenses'],
  ].map(([code, name, type, groupName]) => ({
    id: crypto.randomUUID(),
    code,
    name,
    group_id: groupIds[groupName] || null,
    type,
    is_system: true,
    opening_balance: 0,
    current_balance: 0,
    description: null,
    created_at: now,
    updated_at: now,
  }))

  const categories = [
    'Silk Sarees', 'Cotton Sarees', 'Georgette Sarees',
    'Chiffon Sarees', 'Banarasi Sarees', 'Kanjivaram Sarees',
    'Designer Sarees', 'Casual Sarees', 'Party Wear',
    'Bridal Collection', 'Dresses', 'Kurtis', 'Leggings',
    'Pants', 'T-Shirts', 'Dupattas', 'Dress Materials',
    'Ready-made', 'Other',
  ].map(name => ({ id: crypto.randomUUID(), name, description: null, created_at: now }))

  const expenseCategories = [
    ['Shop Rent', '5200'],
    ['Electricity', '5201'],
    ['Employee Salaries', '5202'],
    ['Transportation', '5203'],
    ['Packaging', '5204'],
    ['Maintenance', '5205'],
    ['Miscellaneous', '5206'],
  ].map(([name, account_code]) => ({ id: crypto.randomUUID(), name, account_code, created_at: now }))

  return {
    users: [],
    business_settings: [{
      id: crypto.randomUUID(),
      name: 'KHUSHI SAREES',
      address: 'Main Road, Kothur',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '509228',
      phone: '9010235773',
      email: '',
      gstin: '',
      services: 'Silk, Banarasi, Kanjivaram & Designer Sarees, Dresses, Kurtis, Leggings, Pants & T-Shirts',
      motto: 'We Are Always Here For You — Quality Fashion & Trusted Value',
      financial_year_start: '2024-04-01',
      currency: 'INR',
      created_at: now,
      updated_at: now,
    }],
    account_groups: accountGroups,
    accounts: systemAccounts,
    categories,
    expense_categories: expenseCategories,
    customers: [],
    suppliers: [],
    employees: [],
    products: [],
    inventory_movements: [],
    sales: [],
    sale_items: [],
    purchases: [],
    purchase_items: [],
    payments: [],
    expenses: [],
    journal_entries: [],
    journal_lines: [],
    salary_records: [],
    audit_logs: [],
    bank_accounts: [],
    cash_bank_entries: [],
  }
}

function normalizeDB(db: DBData): { db: DBData; changed: boolean } {
  let changed = false
  const extraCats = ['Dresses', 'Kurtis', 'Leggings', 'Pants', 'T-Shirts']
  if (Array.isArray(db.categories)) {
    const existingNames = new Set(db.categories.map(c => String(c.name).toLowerCase()))
    for (const name of extraCats) {
      if (!existingNames.has(name.toLowerCase())) {
        db.categories.push({ id: crypto.randomUUID(), name, description: null, created_at: new Date().toISOString() })
        changed = true
      }
    }
  }
  if (Array.isArray(db.business_settings) && db.business_settings[0]) {
    const bs = db.business_settings[0]
    if (!bs.address || bs.address === 'Main Market') {
      bs.address = 'Main Road, Kothur'
      bs.city = bs.city || 'Hyderabad'
      bs.state = bs.state || 'Telangana'
      changed = true
    }
    if (!bs.services) {
      bs.services = 'Silk, Banarasi, Kanjivaram & Designer Sarees, Dresses, Kurtis, Leggings, Pants & T-Shirts'
      changed = true
    }
    if (!bs.motto) {
      bs.motto = 'We Are Always Here For You — Quality Fashion & Trusted Value'
      changed = true
    }
    if (!bs.phone) {
      bs.phone = '9010235773'
      changed = true
    }
  }
  if (!Array.isArray(db.bank_accounts)) { db.bank_accounts = []; changed = true }
  if (!Array.isArray(db.cash_bank_entries)) { db.cash_bank_entries = []; changed = true }
  return { db, changed }
}

function loadDB(): DBData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(DB_FILE)) {
    if (DB_FILE !== SEED_DB_FILE && fs.existsSync(SEED_DB_FILE)) {
      fs.copyFileSync(SEED_DB_FILE, DB_FILE)
    } else {
      const initial = createInitialDB()
      saveDB(initial)
      return initial
    }
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8').replace(/^\uFEFF/, '')
  const parsed = JSON.parse(raw) as DBData
  const { db, changed } = normalizeDB(parsed)
  if (changed) saveDB(db)
  return db
}

function saveDB(db: DBData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  const tmp = DB_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf-8')
  fs.renameSync(tmp, DB_FILE)
}

const BLOB_KEY = 'erp-db.json'

async function loadDBAsync(): Promise<DBData> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const res = await get(BLOB_KEY, { access: 'private', useCache: false })
      if (res && res.statusCode === 200 && res.stream) {
        const raw = (await new Response(res.stream).text()).replace(/^\uFEFF/, '')
        const parsed = JSON.parse(raw) as DBData
        const { db, changed } = normalizeDB(parsed)
        if (changed) await saveDBAsync(db)
        return db
      }
    } catch {
      // If blob does not exist yet or transient error, seed from local/initial
    }
    let seed: DBData
    if (fs.existsSync(SEED_DB_FILE)) {
      const raw = fs.readFileSync(SEED_DB_FILE, 'utf-8').replace(/^\uFEFF/, '')
      seed = normalizeDB(JSON.parse(raw) as DBData).db
    } else {
      seed = createInitialDB()
    }
    await saveDBAsync(seed)
    return seed
  }
  return loadDB()
}

async function saveDBAsync(db: DBData): Promise<void> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(BLOB_KEY, JSON.stringify(db, null, 2), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json',
      cacheControlMaxAge: 0,
    })
    return
  }
  saveDB(db)
}

function applyDefaults(table: string, row: Row): Row {
  const now = new Date().toISOString()
  const base: Row = {
    id: row.id || crypto.randomUUID(),
    ...row,
    created_at: row.created_at || now,
    updated_at: row.updated_at || now,
  }
  if (table === 'customers' || table === 'suppliers') {
    const ob = Number(base.opening_balance) || 0
    base.opening_balance = ob
    base.current_balance = base.current_balance ?? ob
    base.total_purchases = Number(base.total_purchases) || 0
    base.is_active = base.is_active ?? true
  }
  if (table === 'products') {
    base.purchase_price = Number(base.purchase_price) || 0
    base.selling_price = Number(base.selling_price) || 0
    base.mrp = Number(base.mrp) || base.selling_price
    base.discount_percent = Number(base.discount_percent) || 0
    base.barcode = base.barcode || base.sku || `KS${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`
    base.opening_stock = Number(base.opening_stock) || 0
    base.current_stock = base.current_stock ?? base.opening_stock
    base.min_stock_alert = base.min_stock_alert ?? 5
    base.unit = base.unit || 'PCS'
    base.is_active = base.is_active ?? true
  }
  if (table === 'employees') {
    base.monthly_salary = Number(base.monthly_salary) || 0
    base.advance_balance = Number(base.advance_balance) || 0
    base.is_active = base.is_active ?? true
  }
  if (table === 'sales' || table === 'purchases') {
    base.is_return = base.is_return ?? false
    base.subtotal = Number(base.subtotal) || 0
    base.discount_amount = Number(base.discount_amount) || 0
    base.gst_amount = Number(base.gst_amount) || 0
    base.total_amount = Number(base.total_amount) || 0
    base.paid_amount = Number(base.paid_amount) || 0
    base.outstanding_amount = Number(base.outstanding_amount) || 0
  }
  return base
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = []
  let depth = 0
  let curr = ''
  for (const ch of str) {
    if (ch === '(') depth++
    else if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      if (curr.trim()) parts.push(curr.trim())
      curr = ''
    } else {
      curr += ch
    }
  }
  if (curr.trim()) parts.push(curr.trim())
  return parts
}

function hydrateRow(db: DBData, table: string, row: Row, selectExpr: string): Row {
  const tokens = splitTopLevelCommas(selectExpr || '*')
  const hasStar = tokens.includes('*')
  const rels = RELATIONS[table] || {}
  const out: Row = hasStar ? { ...row } : {}

  for (const tok of tokens) {
    if (tok === '*') continue
    const relMatch = tok.match(/^([a-zA-Z0-9_]+)\(([^)]*)\)$/)
    if (relMatch) {
      const relName = relMatch[1]
      const relFields = relMatch[2].split(',').map(s => s.trim()).filter(Boolean)
      const relDef = rels[relName]
      if (!relDef) continue
      const targetRows = db[relDef.table] || []
      if (relDef.many) {
        const matched = targetRows.filter(r => r[relDef.foreignKey] === row[relDef.localKey])
        out[relName] = matched.map(m => pickFields(m, relFields))
      } else {
        const matched = targetRows.find(r => r[relDef.foreignKey] === row[relDef.localKey])
        out[relName] = matched ? pickFields(matched, relFields) : null
      }
    } else if (!hasStar) {
      out[tok] = row[tok]
    }
  }
  return out
}

function pickFields(row: Row, fields: string[]): Row {
  if (fields.length === 0 || fields.includes('*')) return { ...row }
  const res: Row = {}
  for (const f of fields) res[f] = row[f]
  return res
}

function matchesOrCondition(row: Row, expr: string): boolean {
  const clauses = expr.split(',')
  return clauses.some(clause => {
    const parts = clause.split('.')
    if (parts.length < 3) return false
    const col = parts[0]
    const op = parts[1]
    const val = parts.slice(2).join('.')
    const rowVal = String(row[col] ?? '')
    if (op === 'ilike') {
      const pattern = val.replace(/^%|%$/g, '').toLowerCase()
      return rowVal.toLowerCase().includes(pattern)
    }
    if (op === 'eq') return rowVal === val
    return false
  })
}

type QueryResult<T> =
  | { data: T; error: null; count?: number | null }
  | { data: null; error: { message: string }; count?: number | null }

class LocalQueryBuilder<T = Row[]> implements PromiseLike<QueryResult<T>> {
  private table: string
  private mode: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private selectExpr = '*'
  private selectOpts: { count?: 'exact'; head?: boolean } = {}
  private payload: any = null
  private filters: ((row: Row) => boolean)[] = []
  private orderBy: { col: string; ascending: boolean } | null = null
  private limitCount: number | null = null
  private wantSingle = false

  constructor(table: string) {
    this.table = table
  }

  select(columns = '*', options?: { count?: 'exact'; head?: boolean }): LocalQueryBuilder<Row[]> {
    if (this.mode === 'select') {
      this.selectExpr = columns
      if (options) this.selectOpts = options
    } else {
      this.selectExpr = columns
    }
    return this as unknown as LocalQueryBuilder<Row[]>
  }

  insert(rows: Row | Row[]): LocalQueryBuilder<Row[]> {
    this.mode = 'insert'
    this.payload = Array.isArray(rows) ? rows : [rows]
    return this as unknown as LocalQueryBuilder<Row[]>
  }

  update(values: Row): LocalQueryBuilder<Row[]> {
    this.mode = 'update'
    this.payload = values
    return this as unknown as LocalQueryBuilder<Row[]>
  }

  delete(): LocalQueryBuilder<null> {
    this.mode = 'delete'
    return this as unknown as LocalQueryBuilder<null>
  }

  eq(col: string, val: any) {
    this.filters.push(r => r[col] === val)
    return this
  }

  neq(col: string, val: any) {
    this.filters.push(r => r[col] !== val)
    return this
  }

  gt(col: string, val: any) {
    this.filters.push(r => (r[col] ?? 0) > val)
    return this
  }

  gte(col: string, val: any) {
    this.filters.push(r => r[col] !== undefined && r[col] !== null && r[col] >= val)
    return this
  }

  lt(col: string, val: any) {
    this.filters.push(r => r[col] !== undefined && r[col] !== null && r[col] < val)
    return this
  }

  lte(col: string, val: any) {
    this.filters.push(r => r[col] !== undefined && r[col] !== null && r[col] <= val)
    return this
  }

  ilike(col: string, val: string) {
    const pattern = val.replace(/^%|%$/g, '').toLowerCase()
    this.filters.push(r => String(r[col] ?? '').toLowerCase().includes(pattern))
    return this
  }

  or(expr: string) {
    this.filters.push(r => matchesOrCondition(r, expr))
    return this
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: opts?.ascending ?? true }
    return this
  }

  limit(n: number) {
    this.limitCount = n
    return this
  }

  single(): LocalQueryBuilder<Row> {
    this.wantSingle = true
    return this as unknown as LocalQueryBuilder<Row>
  }

  private async execute(): Promise<QueryResult<T>> {
    try {
      const db = await loadDBAsync()
      if (!db[this.table]) db[this.table] = []

      if (this.mode === 'insert') {
        const inserted = (this.payload as Row[]).map(r => applyDefaults(this.table, r))
        db[this.table].push(...inserted)
        await saveDBAsync(db)
        const hydrated = inserted.map(r => hydrateRow(db, this.table, r, this.selectExpr))
        if (this.wantSingle) return { data: (hydrated[0] ?? null) as T, error: null }
        return { data: hydrated as unknown as T, error: null }
      }

      if (this.mode === 'update') {
        const updated: Row[] = []
        const now = new Date().toISOString()
        db[this.table] = db[this.table].map(row => {
          if (this.filters.every(fn => fn(row))) {
            const next = { ...row, ...this.payload, updated_at: now }
            updated.push(next)
            return next
          }
          return row
        })
        await saveDBAsync(db)
        const hydrated = updated.map(r => hydrateRow(db, this.table, r, this.selectExpr))
        if (this.wantSingle) {
          if (hydrated.length === 0) return { data: null, error: { message: 'Record not found' } }
          return { data: hydrated[0] as T, error: null }
        }
        return { data: hydrated as unknown as T, error: null }
      }

      if (this.mode === 'delete') {
        const deletedIds: string[] = []
        db[this.table] = db[this.table].filter(row => {
          if (this.filters.every(fn => fn(row))) {
            deletedIds.push(row.id)
            return false
          }
          return true
        })
        // Cascade deletes
        if (this.table === 'sales' && deletedIds.length > 0) {
          db.sale_items = (db.sale_items || []).filter(i => !deletedIds.includes(i.sale_id))
        }
        if (this.table === 'purchases' && deletedIds.length > 0) {
          db.purchase_items = (db.purchase_items || []).filter(i => !deletedIds.includes(i.purchase_id))
        }
        await saveDBAsync(db)
        return { data: null as unknown as T, error: null }
      }

      // SELECT
      let rows = db[this.table].filter(row => this.filters.every(fn => fn(row)))
      const totalCount = rows.length

      if (this.orderBy) {
        const { col, ascending } = this.orderBy
        rows = [...rows].sort((a, b) => {
          const av = a[col] ?? ''
          const bv = b[col] ?? ''
          if (av < bv) return ascending ? -1 : 1
          if (av > bv) return ascending ? 1 : -1
          return 0
        })
      }

      if (this.limitCount !== null) {
        rows = rows.slice(0, this.limitCount)
      }

      if (this.selectOpts.head) {
        return { data: null as unknown as T, count: totalCount, error: null }
      }

      const hydrated = rows.map(r => hydrateRow(db, this.table, r, this.selectExpr))
      if (this.wantSingle) {
        if (hydrated.length === 0) return { data: null, error: { message: 'Not found' } }
        return { data: hydrated[0] as T, error: null }
      }
      return { data: hydrated as unknown as T, count: this.selectOpts.count ? totalCount : undefined, error: null }
    } catch (e: any) {
      return { data: null, error: { message: e?.message || 'Database error' } }
    }
  }

  then<TResult1 = QueryResult<T>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected)
  }
}

export function createLocalDb() {
  return {
    from(table: string) {
      return new LocalQueryBuilder(table)
    },
  }
}
