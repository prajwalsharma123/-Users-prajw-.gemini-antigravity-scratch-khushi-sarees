'use client'
import { useEffect, useRef, useState } from 'react'
import JsBarcode from 'jsbarcode'
import { Employee } from '@/lib/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { downloadSalaryReceiptPDF, formatSalaryMonth, getSalaryReceiptNo } from '@/components/SalaryReceiptPDF'
import { Plus, UserCog, IndianRupee, X, Trash2, Receipt, Download, Printer, FileText } from 'lucide-react'

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [salaries, setSalaries] = useState<any[]>([])
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showEmpModal, setShowEmpModal] = useState(false)
  const [payEmp, setPayEmp] = useState<Employee | null>(null)
  const [receiptRecord, setReceiptRecord] = useState<any | null>(null)
  const receiptBarcodeRef = useRef<SVGSVGElement | null>(null)

  const [empForm, setEmpForm] = useState({
    name: '', phone: '', designation: '', monthly_salary: '', joining_date: new Date().toISOString().split('T')[0], address: ''
  })
  const [payForm, setPayForm] = useState({
    salary_month: new Date().toISOString().substring(0, 7) + '-01',
    advance_deduction: '0',
    paid_amount: '',
    payment_method: 'cash',
    notes: ''
  })
  const [saving, setSaving] = useState(false)

  async function loadAll() {
    setLoading(true)
    const [e, s, st] = await Promise.all([
      fetch('/api/employees').then(r => r.json()),
      fetch('/api/salary').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()).catch(() => null),
    ])
    setEmployees(Array.isArray(e) ? e : [])
    setSalaries(Array.isArray(s) ? s : [])
    setSettings(st)
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [])

  useEffect(() => {
    if (receiptRecord && receiptBarcodeRef.current) {
      try {
        JsBarcode(receiptBarcodeRef.current, getSalaryReceiptNo(receiptRecord), {
          format: 'CODE128',
          width: 1.5,
          height: 36,
          displayValue: true,
          fontSize: 10,
          margin: 4,
          background: '#ffffff',
          lineColor: '#000000',
        })
      } catch {}
    }
  }, [receiptRecord])

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...empForm,
        monthly_salary: parseFloat(empForm.monthly_salary) || 0,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowEmpModal(false)
      setEmpForm({ name: '', phone: '', designation: '', monthly_salary: '', joining_date: new Date().toISOString().split('T')[0], address: '' })
      loadAll()
    }
  }

  async function handleDeleteEmployee(emp: Employee) {
    if (!confirm(`Delete employee "${emp.name}"?`)) return
    const res = await fetch(`/api/employees/${emp.id}`, { method: 'DELETE' })
    if (res.ok) loadAll()
  }

  async function handleDeleteSalary(id: string) {
    if (!confirm('Delete this salary payment record?')) return
    const res = await fetch(`/api/salary/${id}`, { method: 'DELETE' })
    if (res.ok) loadAll()
  }

  async function handlePaySalary(e: React.FormEvent) {
    e.preventDefault()
    if (!payEmp) return
    setSaving(true)
    const basic = payEmp.monthly_salary || 0
    const adv = parseFloat(payForm.advance_deduction) || 0
    const net = Math.max(0, basic - adv)
    const paid = parseFloat(payForm.paid_amount) || net
    const res = await fetch('/api/salary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employee_id: payEmp.id,
        salary_month: payForm.salary_month,
        basic_salary: basic,
        advance_deduction: adv,
        net_salary: net,
        paid_amount: paid,
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: payForm.payment_method,
        status: paid >= net ? 'paid' : paid > 0 ? 'partial' : 'pending',
        notes: payForm.notes,
      }),
    })
    setSaving(false)
    if (res.ok) {
      const created = await res.json()
      setPayEmp(null)
      await loadAll()
      // Open salary receipt right away after paying!
      setReceiptRecord(created)
    }
  }

  const totalPayroll = employees.filter(e => e.is_active).reduce((s, e) => s + (e.monthly_salary || 0), 0)
  const totalPaidSalary = salaries.reduce((s, r) => s + Number(r.paid_amount || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Employees &amp; Salary Receipts</h1>
          <p className="text-sm text-stone-500 mt-0.5">Manage staff details, monthly salaries, and printable salary payment receipts</p>
        </div>
        <button onClick={() => setShowEmpModal(true)} className="btn-primary flex items-center gap-2 w-fit">
          <Plus size={16} /> Add Employee
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="stat-card" style={{ borderLeft: '4px solid #6B1A1A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Active Staff</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{employees.filter(e => e.is_active).length}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #2563EB' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Monthly Payroll</p>
          <p className="text-xl font-bold text-stone-800 mt-1">{formatCurrency(totalPayroll)}</p>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #16A34A' }}>
          <p className="text-xs text-stone-500 uppercase font-medium">Total Salary Paid ({salaries.length} Receipts)</p>
          <p className="text-xl font-bold text-green-700 mt-1">{formatCurrency(totalPaidSalary)}</p>
        </div>
      </div>

      {/* Employees Table */}
      <div className="card overflow-hidden print:hidden">
        <div className="px-5 py-4 border-b border-stone-100 font-semibold" style={{ color: '#6B1A1A' }}>
          Staff Directory
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Monthly Salary</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-stone-400">Loading employees…</td></tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-400">
                    <UserCog size={32} className="mx-auto mb-2 opacity-30" />
                    No employees added yet
                  </td>
                </tr>
              ) : (
                employees.map(emp => (
                  <tr key={emp.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-medium">{emp.name}</td>
                    <td className="px-4 py-3 text-stone-600">{emp.designation || 'Staff'}</td>
                    <td className="px-4 py-3 text-stone-600">{emp.phone || '—'}</td>
                    <td className="px-4 py-3 text-stone-500 text-xs">{emp.joining_date ? formatDate(emp.joining_date) : '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(emp.monthly_salary)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${emp.is_active ? 'badge-paid' : 'badge-credit'}`}>
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setPayEmp(emp)
                            setPayForm(f => ({ ...f, paid_amount: String(emp.monthly_salary || 0), advance_deduction: '0', notes: '' }))
                          }}
                          className="btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1"
                        >
                          <IndianRupee size={12} /> Pay Salary
                        </button>
                        <button onClick={() => handleDeleteEmployee(emp)} className="p-1.5 rounded hover:bg-red-50" title="Delete Employee">
                          <Trash2 size={14} className="text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Salary History & Receipts */}
      <div className="card overflow-hidden print:hidden">
        <div className="px-5 py-4 border-b border-stone-100 font-semibold flex items-center gap-2" style={{ color: '#6B1A1A' }}>
          <Receipt size={16} /> Salary Payment History &amp; Receipts
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header text-left">
                <th className="px-4 py-3">Receipt #</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3 text-right">Basic</th>
                <th className="px-4 py-3 text-right">Deduction</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Receipt / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {salaries.length === 0 ? (
                <tr><td colSpan={9} className="py-8 text-center text-stone-400">No salary payments recorded yet</td></tr>
              ) : (
                salaries.map(s => (
                  <tr key={s.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: '#6B1A1A' }}>
                      {getSalaryReceiptNo(s)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {s.employees?.name || '—'}
                      {s.employees?.designation && <div className="text-xs text-stone-400">{s.employees.designation}</div>}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{formatSalaryMonth(s.salary_month)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(s.basic_salary)}</td>
                    <td className="px-4 py-3 text-right text-red-600">{formatCurrency(s.advance_deduction)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">{formatCurrency(s.paid_amount)}</td>
                    <td className="px-4 py-3 uppercase text-xs text-stone-500">{s.payment_method}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize badge-${s.status}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setReceiptRecord(s)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium"
                          style={{ background: '#FAF7F0', color: '#6B1A1A', border: '1px solid #6B1A1A' }}
                        >
                          <FileText size={12} /> Receipt
                        </button>
                        <button onClick={() => handleDeleteSalary(s.id)} className="p-1.5 rounded hover:bg-red-50" title="Delete Salary Record">
                          <Trash2 size={14} className="text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}
      {showEmpModal && (
        <div className="modal-overlay print:hidden" onClick={() => setShowEmpModal(false)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Add Employee</h2>
              <button onClick={() => setShowEmpModal(false)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handleAddEmployee} className="space-y-4">
              <div><label>Full Name *</label><input required value={empForm.name} onChange={e => setEmpForm({ ...empForm, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label>Phone</label><input value={empForm.phone} onChange={e => setEmpForm({ ...empForm, phone: e.target.value })} /></div>
                <div><label>Designation</label><input value={empForm.designation} onChange={e => setEmpForm({ ...empForm, designation: e.target.value })} placeholder="Salesman / Helper" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label>Monthly Salary (₹) *</label><input type="number" min="0" required value={empForm.monthly_salary} onChange={e => setEmpForm({ ...empForm, monthly_salary: e.target.value })} /></div>
                <div><label>Joining Date</label><input type="date" value={empForm.joining_date} onChange={e => setEmpForm({ ...empForm, joining_date: e.target.value })} /></div>
              </div>
              <div><label>Address</label><textarea rows={2} value={empForm.address} onChange={e => setEmpForm({ ...empForm, address: e.target.value })} /></div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setShowEmpModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Add Employee'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Salary Modal */}
      {payEmp && (
        <div className="modal-overlay print:hidden" onClick={() => setPayEmp(null)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Pay Salary: {payEmp.name}</h2>
              <button onClick={() => setPayEmp(null)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={handlePaySalary} className="space-y-4">
              <div><label>Salary Month *</label><input type="date" required value={payForm.salary_month} onChange={e => setPayForm({ ...payForm, salary_month: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label>Basic Salary</label><input disabled value={formatCurrency(payEmp.monthly_salary)} /></div>
                <div>
                  <label>Advance Deduction (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={payForm.advance_deduction}
                    onChange={e => {
                      const adv = parseFloat(e.target.value) || 0
                      const net = Math.max(0, (payEmp.monthly_salary || 0) - adv)
                      setPayForm({ ...payForm, advance_deduction: e.target.value, paid_amount: String(net) })
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label>Amount Paid (₹) *</label><input type="number" min="0" required value={payForm.paid_amount} onChange={e => setPayForm({ ...payForm, paid_amount: e.target.value })} /></div>
                <div>
                  <label>Payment Method</label>
                  <select value={payForm.payment_method} onChange={e => setPayForm({ ...payForm, payment_method: e.target.value })}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                  </select>
                </div>
              </div>
              <div><label>Notes</label><textarea rows={2} value={payForm.notes} onChange={e => setPayForm({ ...payForm, notes: e.target.value })} placeholder="Bonus, overtime, advance settled, etc." /></div>
              <div className="flex justify-end gap-3 pt-2 border-t">
                <button type="button" onClick={() => setPayEmp(null)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Paying…' : 'Pay & Generate Receipt'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Salary Payment Receipt Preview Modal */}
      {receiptRecord && (
        <div className="modal-overlay print:static print:bg-transparent print:p-0" onClick={() => setReceiptRecord(null)}>
          <div className="modal-box print:shadow-none print:max-w-full print:p-0" style={{ maxWidth: 680 }} onClick={e => e.stopPropagation()}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 print:hidden">
              <h2 className="text-base font-bold" style={{ color: '#6B1A1A' }}>Salary Payment Receipt</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => downloadSalaryReceiptPDF(receiptRecord, settings, 'a4')} className="btn-primary text-xs flex items-center gap-1.5">
                  <Download size={14} /> A4 Salary Slip PDF
                </button>
                <button onClick={() => downloadSalaryReceiptPDF(receiptRecord, settings, 'thermal')} className="btn-secondary text-xs flex items-center gap-1.5">
                  <Receipt size={14} /> 80mm Thermal PDF
                </button>
                <button onClick={() => window.print()} className="btn-secondary text-xs flex items-center gap-1.5">
                  <Printer size={14} /> Print
                </button>
                <button onClick={() => setReceiptRecord(null)} className="p-1.5 rounded hover:bg-gray-100"><X size={18} /></button>
              </div>
            </div>

            {/* Luxury Maroon & Gold Salary Slip UI */}
            <div className="border rounded-xl overflow-hidden bg-white">
              <div className="px-6 py-4 text-white flex justify-between items-start" style={{ background: '#6B1A1A', borderBottom: '3px solid #D4AF37' }}>
                <div className="flex items-center gap-3">
                  <img src="/logo.png" alt="KHUSHI SAREES" className="w-11 h-11 rounded-lg object-contain bg-white p-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-lg font-bold tracking-wide">{settings?.name || 'KHUSHI SAREES'}</div>
                    <div className="text-xs text-amber-100">
                      {[settings?.address || 'Main Road, Kothur', settings?.city || 'Hyderabad', settings?.state].filter(Boolean).join(', ')}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: '#D4AF37' }}>Salary Receipt</div>
                  <div className="text-sm font-bold font-mono">{getSalaryReceiptNo(receiptRecord)}</div>
                  <div className="text-xs text-amber-100">Date: {receiptRecord.payment_date || '—'}</div>
                </div>
              </div>

              <div className="p-6 space-y-5 text-sm">
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg border border-stone-200" style={{ background: '#FAF7F0' }}>
                  <div>
                    <div className="text-xs text-stone-500">Employee Name</div>
                    <div className="font-bold text-stone-800">{receiptRecord.employees?.name || 'Employee'}</div>
                    <div className="text-xs text-stone-500">{receiptRecord.employees?.designation || 'Staff'}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-stone-500">Salary Month</div>
                    <div className="font-bold text-stone-800">{formatSalaryMonth(receiptRecord.salary_month)}</div>
                    {receiptRecord.employees?.phone && (
                      <div className="text-xs text-stone-500">Ph: {receiptRecord.employees.phone}</div>
                    )}
                  </div>
                </div>

                <table className="w-full text-sm border border-stone-200 rounded">
                  <thead>
                    <tr className="table-header text-left">
                      <th className="px-4 py-2">Salary Breakdown</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    <tr>
                      <td className="px-4 py-2.5">Basic Monthly Salary</td>
                      <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(receiptRecord.basic_salary)}</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">Less: Advance Deduction</td>
                      <td className="px-4 py-2.5 text-right text-red-600">-{formatCurrency(receiptRecord.advance_deduction)}</td>
                    </tr>
                    <tr className="bg-stone-50">
                      <td className="px-4 py-2.5 font-semibold">Net Salary Payable</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(receiptRecord.net_salary)}</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-bold" style={{ color: '#6B1A1A' }}>
                        Amount Paid ({String(receiptRecord.payment_method || 'cash').toUpperCase()})
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-green-700 text-base">
                        {formatCurrency(receiptRecord.paid_amount)}
                      </td>
                    </tr>
                    {Math.max(0, Number(receiptRecord.net_salary || 0) - Number(receiptRecord.paid_amount || 0)) > 0 && (
                      <tr>
                        <td className="px-4 py-2.5 text-red-600 font-medium">Remaining Pending</td>
                        <td className="px-4 py-2.5 text-right text-red-600 font-bold">
                          {formatCurrency(Math.max(0, Number(receiptRecord.net_salary || 0) - Number(receiptRecord.paid_amount || 0)))}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {receiptRecord.notes && (
                  <p className="text-xs text-stone-500"><strong>Notes:</strong> {receiptRecord.notes}</p>
                )}

                <div className="flex flex-col sm:flex-row justify-between items-end gap-4 pt-4 border-t border-stone-200">
                  <div>
                    <svg ref={receiptBarcodeRef} className="max-w-[180px] h-12" />
                  </div>
                  <div className="flex gap-8 text-xs text-stone-600 pt-4">
                    <div className="text-center">
                      <div className="border-t border-stone-400 w-28 pt-1">Employee Sign</div>
                    </div>
                    <div className="text-center">
                      <div className="border-t border-stone-400 w-28 pt-1">Authorized Sign</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
