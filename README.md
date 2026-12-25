# KHUSHI SAREES — Retail Accounting & Inventory ERP

Complete Next.js + TypeScript + Tailwind CSS + Supabase PostgreSQL retail ERP built for **KHUSHI SAREES**.

## Setup Instructions

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Run Database Migration**:
   - Open Supabase SQL Editor and run `supabase/schema.sql`.
3. **Create an Admin User**:
   - In Supabase Dashboard -> Authentication -> Users -> Add User (email + password).
4. **Configure Environment Variables**:
   - Update `.env.local` with your Supabase project credentials:
     ```env
     NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
     SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
     ```
5. **Run Locally**:
   ```bash
   npm install
   npm run dev
   ```

## Included Modules
- **Dashboard**: Real-time sales, expenses, outstanding receivables/payables, inventory valuation, recent sales & low-stock alerts.
- **Sales**: Invoice creation, multi-item billing, GST & discounts, cash/UPI/bank/credit/partial payments, automatic stock deduction, A4 & 80mm thermal PDF invoices, sale reversal.
- **Purchases**: Supplier bills, automatic stock addition, partial/credit tracking.
- **Inventory**: Product catalog, saree attributes (fabric, design, color), stock adjustments, low-stock alerts.
- **Customers & Suppliers**: Party registration, individual ledgers, outstanding dues, payment collection/payout.
- **Expenses & Payroll**: Expense categories with charts, employee directory, salary payment tracking.
- **Accounting & Reports**: Chart of Accounts, Day Book, Cash Book, Trial Balance, Sales Report (CSV export), Profit & Loss Statement, Outstanding Balances Report.
- **Settings**: Shop profile, GSTIN, address, financial year configuration.
