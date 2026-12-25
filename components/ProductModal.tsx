'use client'
import { useState } from 'react'
import { Product } from '@/lib/types'
import { X } from 'lucide-react'

interface ProductModalProps {
  product: Product | null
  categories: { id: string; name: string }[]
  onClose: () => void
  onSave: () => void
}

export default function ProductModal({ product, categories, onClose, onSave }: ProductModalProps) {
  const [form, setForm] = useState({
    sku: product?.sku || '',
    barcode: product?.barcode || product?.sku || '',
    name: product?.name || '',
    category_id: product?.category_id || '',
    new_category: '',
    fabric: product?.fabric || '',
    design: product?.design || '',
    color: product?.color || '',
    description: product?.description || '',
    purchase_price: product?.purchase_price ?? 0,
    mrp: product?.mrp ?? product?.selling_price ?? 0,
    discount_percent: product?.discount_percent ?? 0,
    selling_price: product?.selling_price ?? 0,
    gst_rate: product?.gst_rate ?? 5,
    opening_stock: product?.opening_stock ?? 0,
    current_stock: product?.current_stock ?? 0,
    min_stock_alert: product?.min_stock_alert ?? 5,
    unit: product?.unit || 'PCS',
    is_active: product?.is_active ?? true,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function handleMrpOrDiscount(nextMrp: number, nextDisc: number) {
    const afterDisc = Math.max(0, Number((nextMrp * (1 - nextDisc / 100)).toFixed(2)))
    setForm(f => ({ ...f, mrp: nextMrp, discount_percent: nextDisc, selling_price: afterDisc }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    let categoryId = form.category_id
    if (form.new_category.trim()) {
      const catRes = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.new_category.trim() }),
      })
      if (catRes.ok) {
        const newCat = await catRes.json()
        categoryId = newCat.id
      }
    }

    const { new_category: _nc, ...rest } = form
    const payload = {
      ...rest,
      category_id: categoryId || null,
      current_stock: product ? form.current_stock : form.opening_stock,
    }
    const url = product ? `/api/products/${product.id}` : '/api/products'
    const method = product ? 'PUT' : 'POST'
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      setError(err.error || 'Failed to save product')
      setSaving(false)
      return
    }
    onSave()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>
            {product ? 'Edit Product' : 'Add New Product (Saree / Dress / Pant / T-Shirt)'}
          </h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
        </div>

        {error && <div className="mb-4 p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label>Product Name *</label>
              <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g., Kanjivaram Silk / Cotton Pant / T-Shirt" />
            </div>
            <div>
              <label>SKU / Code (auto if blank)</label>
              <input value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value, barcode: form.barcode || e.target.value })} placeholder="e.g., KS-SILK-001" />
            </div>
            <div>
              <label>Barcode (auto-generated if blank)</label>
              <input value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} placeholder="Auto-generated for sticker & POS" />
            </div>
            <div>
              <label>Category</label>
              <select value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Select Category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label>Or Add Custom Category</label>
              <input value={form.new_category} onChange={e => setForm({ ...form, new_category: e.target.value })} placeholder="e.g., Leggings, Pants, Shirts" />
            </div>
            <div>
              <label>Fabric</label>
              <input value={form.fabric} onChange={e => setForm({ ...form, fabric: e.target.value })} placeholder="e.g., Pure Silk, Cotton, Lycra" />
            </div>
            <div>
              <label>Design</label>
              <input value={form.design} onChange={e => setForm({ ...form, design: e.target.value })} placeholder="e.g., Zari Border, Printed" />
            </div>
            <div>
              <label>Color</label>
              <input value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} placeholder="e.g., Crimson Red, Black" />
            </div>
            <div>
              <label>Purchase Price (₹) *</label>
              <input type="number" step="0.01" min="0" required value={form.purchase_price} onChange={e => setForm({ ...form, purchase_price: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <label>MRP / Before Discount (₹) *</label>
              <input type="number" step="0.01" min="0" required value={form.mrp} onChange={e => handleMrpOrDiscount(parseFloat(e.target.value) || 0, form.discount_percent)} />
            </div>
            <div>
              <label>Discount (%)</label>
              <input type="number" step="0.1" min="0" max="99" value={form.discount_percent} onChange={e => handleMrpOrDiscount(form.mrp, parseFloat(e.target.value) || 0)} />
            </div>
            <div>
              <label>Selling Price / After Discount (₹) *</label>
              <input type="number" step="0.01" min="0" required value={form.selling_price} onChange={e => setForm({ ...form, selling_price: parseFloat(e.target.value) || 0 })} />
            </div>
            <div>
              <label>GST Rate (%)</label>
              <select value={form.gst_rate} onChange={e => setForm({ ...form, gst_rate: parseFloat(e.target.value) })}>
                <option value={0}>0%</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
              </select>
            </div>
            <div>
              <label>{product ? 'Current Stock' : 'Opening Stock (Generates N Barcodes)'}</label>
              <input
                type="number"
                min="0"
                value={product ? form.current_stock : form.opening_stock}
                onChange={e => {
                  const v = parseInt(e.target.value) || 0
                  setForm(product ? { ...form, current_stock: v } : { ...form, opening_stock: v, current_stock: v })
                }}
              />
            </div>
            <div>
              <label>Min Stock Alert</label>
              <input type="number" min="0" value={form.min_stock_alert} onChange={e => setForm({ ...form, min_stock_alert: parseInt(e.target.value) || 0 })} />
            </div>
            <div>
              <label>Unit</label>
              <input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
            </div>
          </div>

          <div>
            <label>Description</label>
            <textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>

          <div className="flex items-center gap-2">
            <input type="checkbox" id="is_active" style={{ width: 'auto' }} checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} />
            <label htmlFor="is_active" style={{ marginBottom: 0 }}>Active product</label>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : product ? 'Update Product' : 'Add Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
