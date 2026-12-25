'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Supplier, Product } from '@/lib/types'
import { Plus, Trash2, Search, ArrowLeft } from 'lucide-react'

function fmt(n: number) {
  return '₹' + (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

interface LineItem {
  product_id: string
  product_name: string
  quantity: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
}

const emptyItem = (): LineItem => ({
  product_id: '',
  product_name: '',
  quantity: 1,
  unit_price: 0,
  gst_rate: 0,
  gst_amount: 0,
  total_amount: 0,
})

function computeItem(item: LineItem): LineItem {
  const base = item.quantity * item.unit_price
  const gst_amount = parseFloat(((base * item.gst_rate) / 100).toFixed(2))
  const total_amount = parseFloat((base + gst_amount).toFixed(2))
  return { ...item, gst_amount, total_amount }
}

export default function NewPurchasePage() {
  const router = useRouter()
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [productSearch, setProductSearch] = useState('')
  const [items, setItems] = useState<LineItem[]>([emptyItem()])
  const [form, setForm] = useState({
    supplier_id: '',
    bill_number: '',
    purchase_date: new Date().toISOString().split('T')[0],
    payment_method: 'cash' as const,
    paid_amount: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [productDropdown, setProductDropdown] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/suppliers').then(r => r.json()).then(d => setSuppliers(Array.isArray(d) ? d : []))
    fetch('/api/products').then(r => r.json()).then(d => setProducts(Array.isArray(d) ? d : []))
  }, [])

  const subtotal = items.reduce((s, i) => s + (i.total_amount || 0), 0)
  const gstTotal = items.reduce((s, i) => s + (i.gst_amount || 0), 0)
  const grandTotal = subtotal
  const paidNum = parseFloat(form.paid_amount) || 0
  const outstanding = grandTotal - paidNum

  function updateItem(idx: number, patch: Partial<LineItem>) {
    setItems(prev => {
      const updated = [...prev]
      updated[idx] = computeItem({ ...updated[idx], ...patch })
      return updated
    })
  }

  function removeItem(idx: number) {
    setItems(prev => prev.length === 1 ? [emptyItem()] : prev.filter((_, i) => i !== idx))
  }

  function selectProduct(idx: number, p: Product) {
    updateItem(idx, {
      product_id: p.id,
      product_name: p.name,
      unit_price: p.purchase_price,
      gst_rate: p.gst_rate,
    })
    setProductDropdown(null)
    setProductSearch('')
  }

  const filteredProducts = products.filter(p =>
    !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase()) || (p.sku || '').toLowerCase().includes(productSearch.toLowerCase())
  ).slice(0, 10)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (items.every(i => !i.product_name)) { setError('Add at least one item'); return }
    setSaving(true); setError('')

    const validItems = items.filter(i => i.product_name)
    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          paid_amount: paidNum,
          items: validItems,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Failed to save purchase'); setSaving(false); return }
      router.push('/purchases')
    } catch {
      setError('Network error. Please try again.')
      setSaving(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-gray-100">
          <ArrowLeft size={20} className="text-gray-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>New Purchase</h1>
          <p className="text-sm text-gray-500">Record a new stock purchase from supplier</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-700 mb-4">Purchase Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label>Supplier</label>
              <select value={form.supplier_id} onChange={e => setForm(f => ({ ...f, supplier_id: e.target.value }))}>
                <option value="">— No Supplier —</option>
                {suppliers.filter(s => s.is_active).map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Bill Number</label>
              <input
                placeholder="Supplier bill/invoice number"
                value={form.bill_number}
                onChange={e => setForm(f => ({ ...f, bill_number: e.target.value }))}
              />
            </div>
            <div>
              <label>Purchase Date</label>
              <input
                type="date"
                required
                value={form.purchase_date}
                onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-700">Items</h2>
            <button type="button" className="btn-secondary text-sm py-1.5 flex items-center gap-1.5" onClick={() => setItems(p => [...p, emptyItem()])}>
              <Plus size={14} /> Add Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header">
                  <th className="px-3 py-2 text-left min-w-[200px]">Product</th>
                  <th className="px-3 py-2 text-center w-20">Qty</th>
                  <th className="px-3 py-2 text-right w-28">Unit Price</th>
                  <th className="px-3 py-2 text-center w-20">GST %</th>
                  <th className="px-3 py-2 text-right w-24">GST Amt</th>
                  <th className="px-3 py-2 text-right w-28">Total</th>
                  <th className="px-3 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={idx} className="border-t border-gray-100">
                    <td className="px-3 py-2 relative">
                      <div className="relative">
                        <input
                          placeholder="Search or type product..."
                          value={productDropdown === idx ? productSearch : item.product_name}
                          onChange={e => {
                            setProductSearch(e.target.value)
                            setProductDropdown(idx)
                            if (!item.product_id) updateItem(idx, { product_name: e.target.value })
                          }}
                          onFocus={() => { setProductDropdown(idx); setProductSearch('') }}
                          onBlur={() => setTimeout(() => setProductDropdown(null), 200)}
                          required
                        />
                        {productDropdown === idx && filteredProducts.length > 0 && (
                          <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-48 overflow-y-auto">
                            {filteredProducts.map(p => (
                              <div
                                key={p.id}
                                className="px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm"
                                onMouseDown={() => selectProduct(idx, p)}
                              >
                                <div className="font-medium">{p.name}</div>
                                <div className="text-xs text-gray-400">{p.sku} · Stock: {p.current_stock} · {fmt(p.purchase_price)}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number" min="0.01" step="0.01"
                        className="text-center"
                        value={item.quantity}
                        onChange={e => updateItem(idx, { quantity: parseFloat(e.target.value) || 0 })}
                        required
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number" min="0" step="0.01"
                        className="text-right"
                        value={item.unit_price}
                        onChange={e => updateItem(idx, { unit_price: parseFloat(e.target.value) || 0 })}
                        required
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number" min="0" max="28" step="0.5"
                        className="text-center"
                        value={item.gst_rate}
                        onChange={e => updateItem(idx, { gst_rate: parseFloat(e.target.value) || 0 })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right text-gray-500">{fmt(item.gst_amount)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{fmt(item.total_amount)}</td>
                    <td className="px-3 py-2 text-center">
                      <button type="button" onClick={() => removeItem(idx)} className="p-1 hover:text-red-500 text-gray-400">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gray-200 font-semibold">
                  <td colSpan={4} className="px-3 py-2 text-right text-gray-600">Subtotal (excl. GST)</td>
                  <td className="px-3 py-2 text-right text-gray-500">{fmt(gstTotal)}</td>
                  <td className="px-3 py-2 text-right" style={{ color: '#6B1A1A' }}>{fmt(grandTotal)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Payment */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-700 mb-4">Payment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label>Payment Method</label>
              <select value={form.payment_method} onChange={e => setForm(f => ({ ...f, payment_method: e.target.value as any }))}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank Transfer</option>
                <option value="credit">Credit (Pay Later)</option>
                <option value="mixed">Mixed</option>
              </select>
            </div>
            <div>
              <label>Amount Paid Now (₹)</label>
              <input
                type="number" min="0" step="0.01"
                placeholder="0.00"
                value={form.paid_amount}
                onChange={e => setForm(f => ({ ...f, paid_amount: e.target.value }))}
              />
            </div>
            <div className="sm:pt-5">
              <div className="p-3 rounded-lg" style={{ background: '#FAF7F0', border: '1px solid #EDE9DF' }}>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Grand Total:</span>
                  <span className="font-bold" style={{ color: '#6B1A1A' }}>{fmt(grandTotal)}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-600">Paid:</span>
                  <span className="text-green-700 font-medium">{fmt(paidNum)}</span>
                </div>
                <div className="flex justify-between text-sm mt-1 pt-1 border-t">
                  <span className="text-gray-600">Outstanding:</span>
                  <span className={`font-bold ${outstanding > 0 ? 'text-red-600' : 'text-green-700'}`}>{fmt(outstanding)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <label>Notes</label>
            <textarea
              rows={2}
              placeholder="Any additional notes..."
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </div>

        {/* Error & Submit */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => router.back()} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Purchase'}
          </button>
        </div>
      </form>
    </div>
  )
}
