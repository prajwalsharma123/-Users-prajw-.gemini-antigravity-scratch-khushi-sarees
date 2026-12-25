export type PaymentMethod = 'cash' | 'upi' | 'bank' | 'credit' | 'mixed'
export type PaymentStatus = 'paid' | 'partial' | 'credit' | 'pending'
export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense'

export interface Customer {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  gstin?: string
  opening_balance: number
  current_balance: number
  total_purchases: number
  is_active: boolean
  created_at: string
}

export interface Supplier {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  state?: string
  gstin?: string
  opening_balance: number
  current_balance: number
  total_purchases: number
  is_active: boolean
  created_at: string
}

export interface Product {
  id: string
  sku?: string
  barcode?: string
  name: string
  category_id?: string
  fabric?: string
  design?: string
  color?: string
  description?: string
  purchase_price: number
  mrp?: number
  discount_percent?: number
  selling_price: number
  gst_rate: number
  opening_stock: number
  current_stock: number
  min_stock_alert: number
  unit: string
  is_active: boolean
  created_at: string
  categories?: { name: string }
}

export interface Sale {
  id: string
  invoice_number: string
  customer_id?: string
  sale_date: string
  subtotal: number
  discount_amount: number
  gst_amount: number
  total_amount: number
  paid_amount: number
  outstanding_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  notes?: string
  created_at: string
  customers?: { name: string; phone: string }
  sale_items?: SaleItem[]
}

export interface SaleItem {
  id: string
  sale_id: string
  product_id?: string
  product_name: string
  quantity: number
  unit_price: number
  discount_percent: number
  discount_amount: number
  gst_rate: number
  gst_amount: number
  total_amount: number
}

export interface Purchase {
  id: string
  bill_number?: string
  supplier_id?: string
  purchase_date: string
  subtotal: number
  discount_amount: number
  gst_amount: number
  total_amount: number
  paid_amount: number
  outstanding_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  notes?: string
  created_at: string
  suppliers?: { name: string; phone: string }
  purchase_items?: PurchaseItem[]
}

export interface PurchaseItem {
  id: string
  purchase_id: string
  product_id?: string
  product_name: string
  quantity: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
}

export interface Expense {
  id: string
  expense_date: string
  category_id?: string
  amount: number
  payment_method: 'cash' | 'upi' | 'bank'
  description?: string
  created_at: string
  expense_categories?: { name: string }
}

export interface Employee {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  designation?: string
  monthly_salary: number
  joining_date?: string
  is_active: boolean
  advance_balance: number
  created_at: string
}

export interface DashboardStats {
  todaySales: number
  monthlySales: number
  totalPurchases: number
  dailyExpenses: number
  cashBalance: number
  bankBalance: number
  upiBalance: number
  customerOutstanding: number
  supplierOutstanding: number
  totalInventoryQty: number
  totalInventoryValue: number
  netProfit: number
}
