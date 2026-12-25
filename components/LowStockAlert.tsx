'use client'
import { AlertTriangle, Package, ExternalLink } from 'lucide-react'
import Link from 'next/link'

interface LowStockProduct {
  id: string
  name: string
  sku?: string
  current_stock: number
  min_stock_alert: number
}

interface LowStockAlertProps {
  products: LowStockProduct[]
}

export default function LowStockAlert({ products }: LowStockAlertProps) {
  if (!products || products.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-stone-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} style={{ color: '#D97706' }} />
            <h2 className="text-base font-semibold text-stone-800">Low Stock Alerts</h2>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-8 text-stone-400">
          <Package size={36} className="mb-3 opacity-30" />
          <p className="text-sm font-medium text-green-600">All items are well stocked! ✓</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <AlertTriangle size={18} style={{ color: '#D97706' }} />
          <h2 className="text-base font-semibold text-stone-800">Low Stock Alerts</h2>
          <span
            className="ml-1 text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: '#FEF3C7', color: '#D97706' }}
          >
            {products.length}
          </span>
        </div>
        <Link
          href="/inventory"
          className="text-xs font-medium hover:underline flex items-center gap-1"
          style={{ color: '#6B1A1A' }}
        >
          Manage Stock <ExternalLink size={11} />
        </Link>
      </div>

      <div className="divide-y divide-stone-50">
        {products.map((product) => {
          const pct = product.min_stock_alert > 0
            ? Math.min(100, (product.current_stock / product.min_stock_alert) * 100)
            : 0
          const isOut = product.current_stock === 0
          const isCritical = !isOut && pct <= 50

          return (
            <div key={product.id} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50/60 transition-colors">
              {/* Icon */}
              <div
                className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center"
                style={{ background: isOut ? '#FEE2E2' : '#FEF9C3' }}
              >
                <Package size={16} style={{ color: isOut ? '#DC2626' : '#D97706' }} />
              </div>

              {/* Product Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-stone-800 truncate">{product.name}</p>
                {product.sku && (
                  <p className="text-xs text-stone-400 font-mono">{product.sku}</p>
                )}
              </div>

              {/* Stock Badge */}
              <div className="flex-shrink-0 text-right">
                <span
                  className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    background: isOut ? '#FEE2E2' : isCritical ? '#FEF9C3' : '#FEF3C7',
                    color: isOut ? '#DC2626' : '#D97706',
                  }}
                >
                  {isOut ? 'Out of Stock' : `${product.current_stock} left`}
                </span>
                <p className="text-xs text-stone-400 mt-0.5">
                  Min: {product.min_stock_alert}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
