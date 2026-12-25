'use client'
import { useEffect, useState } from 'react'
import { Product } from '@/lib/types'
import { Plus, Search, Edit2, Trash2, QrCode, Package, TrendingDown, AlertTriangle, DollarSign } from 'lucide-react'
import Link from 'next/link'
import ProductModal from '@/components/ProductModal'
import StockAdjustmentModal from '@/components/StockAdjustmentModal'

function fmt(n: number) {
  return '₹' + (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

type Category = { id: string; name: string }

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const [showAdjustModal, setShowAdjustModal] = useState(false)
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null)

  async function loadProducts() {
    setLoading(true)
    const params = new URLSearchParams()
    if (categoryFilter) params.append('category', categoryFilter)
    if (search) params.append('search', search)
    const res = await fetch(`/api/products?${params}`)
    const data = await res.json()
    setProducts(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  useEffect(() => {
    fetch('/api/categories').then(r => r.json()).then(d => setCategories(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => { loadProducts() }, [categoryFilter])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    loadProducts()
  }

  async function handleDeleteProduct(p: Product) {
    if (!confirm(`Delete product "${p.name}"?`)) return
    const res = await fetch(`/api/products/${p.id}`, { method: 'DELETE' })
    if (res.ok) loadProducts()
  }

  // Stats
  const totalProducts = products.length
  const totalStockValue = products.reduce((s, p) => s + (p.current_stock * p.purchase_price), 0)
  const lowStockItems = products.filter(p => p.current_stock <= p.min_stock_alert)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>Inventory</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage products, stock levels, and pricing</p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn-secondary flex items-center gap-2 text-sm"
            onClick={() => setShowAdjustModal(true)}
          >
            <TrendingDown size={15} /> Stock Adjustment
          </button>
          <button
            className="btn-primary flex items-center gap-2"
            onClick={() => { setEditProduct(null); setShowAddModal(true) }}
          >
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ background: '#EDE9DF' }}>
            <Package size={22} style={{ color: '#6B1A1A' }} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Total Products</p>
            <p className="text-2xl font-bold" style={{ color: '#6B1A1A' }}>{totalProducts}</p>
          </div>
        </div>
        <div className="stat-card flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ background: '#D1FAE5' }}>
            <DollarSign size={22} className="text-green-700" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Total Stock Value</p>
            <p className="text-xl font-bold text-green-700">{fmt(totalStockValue)}</p>
            <p className="text-xs text-gray-400">At purchase price</p>
          </div>
        </div>
        <div className="stat-card flex items-center gap-4">
          <div className="p-3 rounded-lg" style={{ background: lowStockItems.length ? '#FEE2E2' : '#D1FAE5' }}>
            <AlertTriangle size={22} className={lowStockItems.length ? 'text-red-600' : 'text-green-600'} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Low Stock Items</p>
            <p className={`text-2xl font-bold ${lowStockItems.length ? 'text-red-600' : 'text-green-600'}`}>{lowStockItems.length}</p>
            <p className="text-xs text-gray-400">Need reorder</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label>Search Product</label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="pl-9"
                placeholder="Name or SKU..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="min-w-[180px]">
            <label>Category</label>
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-primary py-2 px-4">Search</button>
          {(search || categoryFilter) && (
            <button type="button" className="btn-secondary py-2" onClick={() => { setSearch(''); setCategoryFilter('') }}>
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header">
                <th className="px-4 py-3 text-left">SKU</th>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-center">Stock</th>
                <th className="px-4 py-3 text-center">Min Stock</th>
                <th className="px-4 py-3 text-right">Purchase Price</th>
                <th className="px-4 py-3 text-right">Selling Price</th>
                <th className="px-4 py-3 text-right">Stock Value</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={10} className="text-center py-12 text-gray-400">Loading inventory...</td></tr>
              ) : products.length === 0 ? (
                <tr><td colSpan={10} className="text-center py-12 text-gray-400">No products found</td></tr>
              ) : (
                products.map(p => {
                  const isLow = p.current_stock <= p.min_stock_alert
                  return (
                    <tr key={p.id} className={`hover:bg-gray-50 transition-colors ${isLow ? 'bg-red-50' : ''}`}>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        <div>{p.sku || '—'}</div>
                        {p.barcode && <div className="text-[11px] text-amber-700">{p.barcode}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-800">{p.name}</div>
                        {(p.fabric || p.color) && (
                          <div className="text-xs text-gray-400">{[p.fabric, p.color].filter(Boolean).join(' · ')}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{p.categories?.name || '—'}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-bold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>
                          {p.current_stock}
                        </span>
                        {isLow && <div className="text-xs text-red-500">Low!</div>}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-500">{p.min_stock_alert}</td>
                      <td className="px-4 py-3 text-right">{fmt(p.purchase_price)}</td>
                      <td className="px-4 py-3 text-right font-medium" style={{ color: '#6B1A1A' }}>{fmt(p.selling_price)}</td>
                      <td className="px-4 py-3 text-right text-green-700 font-medium">
                        {fmt(p.current_stock * p.purchase_price)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${p.is_active ? 'badge-paid' : 'badge-credit'}`}>
                          {p.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Link href="/barcodes" className="p-1.5 rounded hover:bg-gray-100" title="Print Barcode Stickers">
                            <QrCode size={14} className="text-amber-700" />
                          </Link>
                          <button
                            onClick={() => { setEditProduct(p); setShowAddModal(true) }}
                            className="p-1.5 rounded hover:bg-gray-100"
                            title="Edit"
                          >
                            <Edit2 size={14} className="text-gray-500" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            className="p-1.5 rounded hover:bg-red-50"
                            title="Delete Product"
                          >
                            <Trash2 size={14} className="text-red-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        {products.length > 0 && (
          <div className="px-4 py-3 border-t text-xs text-gray-500 flex justify-between">
            <span>{products.length} product{products.length !== 1 ? 's' : ''}</span>
            <span>Total value: <strong>{fmt(totalStockValue)}</strong></span>
          </div>
        )}
      </div>

      {/* Product Add/Edit Modal */}
      {showAddModal && (
        <ProductModal
          product={editProduct}
          categories={categories}
          onClose={() => { setShowAddModal(false); setEditProduct(null) }}
          onSave={() => { setShowAddModal(false); setEditProduct(null); loadProducts() }}
        />
      )}

      {/* Stock Adjustment Modal */}
      {showAdjustModal && (
        <StockAdjustmentModal
          products={products}
          onClose={() => setShowAdjustModal(false)}
          onSave={() => { setShowAdjustModal(false); loadProducts() }}
        />
      )}
    </div>
  )
}
