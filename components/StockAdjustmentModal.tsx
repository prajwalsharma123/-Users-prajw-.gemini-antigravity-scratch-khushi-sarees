'use client'
import { useState } from 'react'
import { Product } from '@/lib/types'
import { X } from 'lucide-react'

interface StockAdjustmentModalProps {
  products: Product[]
  onClose: () => void
  onSave: () => void
}

export default function StockAdjustmentModal({ products, onClose, onSave }: StockAdjustmentModalProps) {
  const [productId, setProductId] = useState(products[0]?.id || '')
  const [type, setType] = useState<'adjustment_in' | 'adjustment_out'>('adjustment_in')
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productId || quantity <= 0) return
    setSaving(true)
    setError('')

    const res = await fetch('/api/inventory/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId, movement_type: type, quantity, notes }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      setError(err.error || 'Failed to adjust stock')
      setSaving(false)
      return
    }
    onSave()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: '#6B1A1A' }}>Stock Adjustment</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
        </div>

        {error && <div className="mb-4 p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label>Select Product *</label>
            <select required value={productId} onChange={e => setProductId(e.target.value)}>
              <option value="">Choose a product</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock: {p.current_stock})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Adjustment Type</label>
            <select value={type} onChange={e => setType(e.target.value as 'adjustment_in' | 'adjustment_out')}>
              <option value="adjustment_in">Add Stock (+)</option>
              <option value="adjustment_out">Remove Stock (-)</option>
            </select>
          </div>
          <div>
            <label>Quantity *</label>
            <input type="number" min="1" required value={quantity} onChange={e => setQuantity(parseInt(e.target.value) || 1)} />
          </div>
          <div>
            <label>Reason / Notes</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g., Damaged stock, Physical count correction" />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Updating...' : 'Apply Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
