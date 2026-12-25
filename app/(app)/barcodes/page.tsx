'use client'
import { useEffect, useState } from 'react'
import { Product } from '@/lib/types'
import { formatCurrency } from '@/lib/utils'
import { BarcodeStickerCard, ShopInfoQRCard, ShopInfo, StickerPrintItem, downloadStickersPDF } from '@/components/BarcodeSticker'
import { QrCode, Printer, Download, Plus, Trash2, Sparkles } from 'lucide-react'

export default function BarcodesPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [shop, setShop] = useState<ShopInfo | undefined>(undefined)
  const [queue, setQueue] = useState<StickerPrintItem[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [copies, setCopies] = useState('10')
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const [quickForm, setQuickForm] = useState({
    name: '',
    category_id: '',
    customCategory: '',
    purchase_price: '',
    mrp: '',
    discount_percent: '0',
    opening_stock: '10',
    color: '',
    fabric: '',
  })
  const [saving, setSaving] = useState(false)

  async function loadData() {
    const [p, c, s] = await Promise.all([
      fetch('/api/products').then(r => r.json()),
      fetch('/api/categories').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()).catch(() => undefined),
    ])
    const prodList = Array.isArray(p) ? p : []
    setProducts(prodList)
    setCategories(Array.isArray(c) ? c : [])
    if (s && s.name) setShop(s)
    if (prodList[0] && !selectedId) setSelectedId(prodList[0].id)
  }

  useEffect(() => { loadData() }, [])

  function addToQueue(product: Product, count: number) {
    setQueue(prev => {
      const existing = prev.find(i => i.product.id === product.id)
      if (existing) {
        return prev.map(i => i.product.id === product.id ? { ...i, copies: count } : i)
      }
      return [...prev, { product, copies: count }]
    })
  }

  function handleAddSelected() {
    const prod = products.find(p => p.id === selectedId)
    if (!prod) return
    addToQueue(prod, Math.max(1, parseInt(copies) || 1))
  }

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    let catId = quickForm.category_id
    if (quickForm.customCategory.trim()) {
      const catRes = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: quickForm.customCategory.trim() }),
      })
      if (catRes.ok) {
        const newCat = await catRes.json()
        catId = newCat.id
      }
    }

    const mrp = parseFloat(quickForm.mrp) || 0
    const disc = parseFloat(quickForm.discount_percent) || 0
    const selling = Number((mrp * (1 - disc / 100)).toFixed(2))
    const qty = Math.max(1, parseInt(quickForm.opening_stock) || 1)

    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: quickForm.name,
        category_id: catId || null,
        fabric: quickForm.fabric || null,
        color: quickForm.color || null,
        purchase_price: parseFloat(quickForm.purchase_price) || 0,
        mrp,
        discount_percent: disc,
        selling_price: selling,
        opening_stock: qty,
        current_stock: qty,
      }),
    })

    setSaving(false)
    if (res.ok) {
      const created: Product = await res.json()
      await loadData()
      addToQueue(created, qty)
      setShowQuickAdd(false)
      setQuickForm({
        name: '', category_id: '', customCategory: '', purchase_price: '',
        mrp: '', discount_percent: '0', opening_stock: '10', color: '', fabric: '',
      })
    }
  }

  const totalStickers = queue.reduce((s, i) => s + i.copies, 0)
  const previewMrp = parseFloat(quickForm.mrp) || 0
  const previewDisc = parseFloat(quickForm.discount_percent) || 0
  const previewSelling = Math.max(0, previewMrp * (1 - previewDisc / 100))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: '#6B1A1A' }}>
            <QrCode size={24} /> Barcode &amp; QR Sticker Generator
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Generate shop price stickers with before/after discount prices, Code128 barcode &amp; QR code
          </p>
        </div>
        <button onClick={() => setShowQuickAdd(v => !v)} className="btn-primary flex items-center gap-2 w-fit">
          <Plus size={16} /> Quick Add Product + Generate Barcodes
        </button>
      </div>

      {/* Store Info QR Code Card (Main Road Kothur Hyderabad, Motto, Services) */}
      <div className="print:hidden">
        <ShopInfoQRCard shop={shop} />
      </div>

      {/* Quick Add Product + Stock + Auto Barcode */}
      {showQuickAdd && (
        <form onSubmit={handleQuickCreate} className="card p-5 space-y-4 print:hidden">
          <h2 className="font-semibold flex items-center gap-2" style={{ color: '#6B1A1A' }}>
            <Sparkles size={16} /> Add New Stock Item &amp; Generate N Barcodes
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label>Product Name * (Saree, Dress, Pant, T-Shirt…)</label>
              <input required value={quickForm.name} onChange={e => setQuickForm({ ...quickForm, name: e.target.value })} placeholder="e.g., Banarasi Silk Saree / Cotton Pant" />
            </div>
            <div>
              <label>Category</label>
              <select value={quickForm.category_id} onChange={e => setQuickForm({ ...quickForm, category_id: e.target.value })}>
                <option value="">-- Select or type custom below --</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label>Or New Category Name</label>
              <input value={quickForm.customCategory} onChange={e => setQuickForm({ ...quickForm, customCategory: e.target.value })} placeholder="e.g., Ethnic Wear, Jeans" />
            </div>
            <div>
              <label>Purchase Cost (₹)</label>
              <input type="number" step="0.01" min="0" value={quickForm.purchase_price} onChange={e => setQuickForm({ ...quickForm, purchase_price: e.target.value })} placeholder="800" />
            </div>
            <div>
              <label>MRP / Price Before Discount (₹) *</label>
              <input type="number" step="0.01" min="0" required value={quickForm.mrp} onChange={e => setQuickForm({ ...quickForm, mrp: e.target.value })} placeholder="1500" />
            </div>
            <div>
              <label>Discount (%) — After Disc: <strong>{formatCurrency(previewSelling)}</strong></label>
              <input type="number" step="0.1" min="0" max="99" value={quickForm.discount_percent} onChange={e => setQuickForm({ ...quickForm, discount_percent: e.target.value })} />
            </div>
            <div>
              <label>Stock Qty &amp; Stickers to Generate *</label>
              <input type="number" min="1" required value={quickForm.opening_stock} onChange={e => setQuickForm({ ...quickForm, opening_stock: e.target.value })} />
            </div>
            <div>
              <label>Fabric</label>
              <input value={quickForm.fabric} onChange={e => setQuickForm({ ...quickForm, fabric: e.target.value })} placeholder="Silk / Cotton / Denim" />
            </div>
            <div>
              <label>Color</label>
              <input value={quickForm.color} onChange={e => setQuickForm({ ...quickForm, color: e.target.value })} placeholder="Maroon / Black" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowQuickAdd(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Creating…' : `Save Stock & Generate ${quickForm.opening_stock || 1} Barcodes`}
            </button>
          </div>
        </form>
      )}

      {/* Select Existing Product & Sticker Count */}
      <div className="card p-5 space-y-4 print:hidden">
        <h2 className="font-semibold text-sm uppercase tracking-wide" style={{ color: '#6B1A1A' }}>
          Select Product to Print Stickers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label>Product</label>
            <select value={selectedId} onChange={e => {
              setSelectedId(e.target.value)
              const p = products.find(x => x.id === e.target.value)
              if (p && p.current_stock > 0) setCopies(String(p.current_stock))
            }}>
              <option value="">-- Choose Product --</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.barcode || p.sku}) — {formatCurrency(p.selling_price)} | Stock: {p.current_stock}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Number of Stickers</label>
            <input type="number" min="1" max="500" value={copies} onChange={e => setCopies(e.target.value)} />
          </div>
          <button type="button" onClick={handleAddSelected} className="btn-primary h-[38px]">
            + Add to Print Sheet
          </button>
        </div>

        {/* Queue Summary & Print Actions */}
        {queue.length > 0 && (
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-medium text-stone-700">
                Print Queue: <strong>{queue.length}</strong> products, <strong>{totalStickers}</strong> stickers total
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => downloadStickersPDF(queue, 'thermal', shop)} className="btn-primary flex items-center gap-1.5 text-sm">
                  <Download size={15} /> Small Thermal Sticker PDF (50×30mm)
                </button>
                <button onClick={() => downloadStickersPDF(queue, 'a4', shop)} className="btn-secondary flex items-center gap-1.5 text-sm">
                  <Download size={15} /> A4 Sheet PDF (21/page)
                </button>
                <button onClick={() => window.print()} className="btn-secondary flex items-center gap-1.5 text-sm">
                  <Printer size={15} /> Browser Print
                </button>
              </div>
            </div>

            <div className="divide-y divide-stone-100 border rounded-lg">
              {queue.map(item => (
                <div key={item.product.id} className="px-3 py-2 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{item.product.name}</span>
                    <span className="ml-2 text-xs font-mono text-stone-400">{item.product.barcode || item.product.sku}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="1"
                      max="500"
                      style={{ width: 80 }}
                      value={item.copies}
                      onChange={e => addToQueue(item.product, Math.max(1, parseInt(e.target.value) || 1))}
                    />
                    <span className="text-xs text-stone-500">stickers</span>
                    <button onClick={() => setQueue(q => q.filter(x => x.product.id !== item.product.id))} className="p-1 text-red-500 hover:bg-red-50 rounded">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Sticker Preview & Printable Grid */}
      {queue.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-stone-600 print:hidden">
            Sticker Preview ({totalStickers} stickers)
          </h2>
          <div className="flex flex-wrap gap-3">
            {queue.flatMap(item =>
              Array.from({ length: Math.min(item.copies, 100) }).map((_, idx) => (
                <BarcodeStickerCard key={`${item.product.id}-${idx}`} product={item.product} shop={shop} />
              ))
            )}
          </div>
          {totalStickers > 100 && (
            <p className="text-xs text-stone-500 print:hidden">
              Showing preview of up to 100 stickers per item; PDF export generates all {totalStickers} stickers.
            </p>
          )}
        </div>
      ) : (
        <div className="card p-12 text-center text-stone-400 print:hidden">
          <QrCode size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Select a product above or quick-add stock to generate printable shop barcode &amp; QR stickers.</p>
        </div>
      )}
    </div>
  )
}
