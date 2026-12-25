'use client'
import { useEffect, useRef, useState } from 'react'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import jsPDF from 'jspdf'
import { Product } from '@/lib/types'
import { formatCurrency } from '@/lib/utils'

export interface StickerPrintItem {
  product: Product
  copies: number
}

export interface ShopInfo {
  name?: string
  address?: string
  city?: string
  state?: string
  phone?: string
  services?: string
  motto?: string
}

const DEFAULT_SHOP: Required<ShopInfo> = {
  name: 'KHUSHI SAREES',
  address: 'Main Road, Kothur',
  city: 'Hyderabad',
  state: 'Telangana',
  phone: '',
  services: 'Silk, Banarasi, Kanjivaram & Designer Sarees, Dresses, Kurtis, Leggings, Pants & T-Shirts',
  motto: 'We Are Always Here For You — Quality Fashion & Trusted Value',
}

function resolveShop(shop?: ShopInfo): Required<ShopInfo> {
  return {
    name: shop?.name || DEFAULT_SHOP.name,
    address: shop?.address || DEFAULT_SHOP.address,
    city: shop?.city || DEFAULT_SHOP.city,
    state: shop?.state || DEFAULT_SHOP.state,
    phone: shop?.phone || '',
    services: shop?.services || DEFAULT_SHOP.services,
    motto: shop?.motto || DEFAULT_SHOP.motto,
  }
}

export function buildProductQRText(p: Product, shop?: ShopInfo): string {
  const s = resolveShop(shop)
  const code = p.barcode || p.sku || p.id.slice(0, 10)
  const { mrp, selling, discountPct } = getStickerPricing(p)
  const fullAddr = [s.address, s.city, s.state].filter(Boolean).join(', ')
  return [
    `${s.name}`,
    `Address: ${fullAddr}`,
    s.phone ? `Phone: ${s.phone}` : '',
    `Motto: ${s.motto}`,
    `We Sell: ${s.services}`,
    `---`,
    `Item: ${p.name}`,
    `Code: ${code}`,
    discountPct > 0 && mrp > selling
      ? `MRP: Rs.${mrp} | Offer Price: Rs.${selling} (${discountPct}% OFF)`
      : `Price: Rs.${selling}`,
  ].filter(Boolean).join('\n')
}

export function buildShopQRText(shop?: ShopInfo): string {
  const s = resolveShop(shop)
  const fullAddr = [s.address, s.city, s.state].filter(Boolean).join(', ')
  return [
    `${s.name}`,
    `Address: ${fullAddr}`,
    s.phone ? `Phone: ${s.phone}` : '',
    `Motto: ${s.motto}`,
    `Our Services & Collection: ${s.services}`,
    `We are always here to serve you at ${fullAddr}!`,
  ].filter(Boolean).join('\n')
}

function getStickerPricing(p: Product) {
  const mrp = Number(p.mrp) || Number(p.selling_price) || 0
  const selling = Number(p.selling_price) || 0
  const discountPct = Number(p.discount_percent) || (mrp > selling && mrp > 0 ? Math.round(((mrp - selling) / mrp) * 100) : 0)
  return { mrp, selling, discountPct }
}

export function ShopInfoQRCard({ shop }: { shop?: ShopInfo }) {
  const [qrUrl, setQrUrl] = useState('')
  const s = resolveShop(shop)
  const fullAddr = [s.address, s.city, s.state].filter(Boolean).join(', ')

  useEffect(() => {
    QRCode.toDataURL(buildShopQRText(shop), { width: 180, margin: 2, errorCorrectionLevel: 'M' })
      .then(setQrUrl)
      .catch(() => {})
  }, [shop])

  return (
    <div className="bg-white border-2 rounded-xl p-4 flex items-center gap-4" style={{ borderColor: '#D4AF37' }}>
      {qrUrl && <img src={qrUrl} alt="Shop QR Code" className="w-28 h-28 flex-shrink-0 border border-stone-200 rounded" />}
      <div className="text-xs space-y-1">
        <div className="text-sm font-bold" style={{ color: '#6B1A1A' }}>{s.name} — Store Info QR</div>
        <p className="text-stone-700"><strong>Address:</strong> {fullAddr}</p>
        <p className="text-stone-700"><strong>Motto:</strong> {s.motto}</p>
        <p className="text-stone-600"><strong>Services:</strong> {s.services}</p>
        <p className="text-[11px] text-amber-700 pt-0.5">Every product QR sticker also embeds these full shop details &amp; address.</p>
      </div>
    </div>
  )
}

export function BarcodeStickerCard({ product, shop }: { product: Product; shop?: ShopInfo }) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [qrUrl, setQrUrl] = useState('')
  const code = product.barcode || product.sku || product.id.slice(0, 10)
  const { mrp, selling, discountPct } = getStickerPricing(product)
  const s = resolveShop(shop)

  useEffect(() => {
    if (svgRef.current && code) {
      try {
        JsBarcode(svgRef.current, code, {
          format: 'CODE128',
          width: 1.5,
          height: 34,
          displayValue: true,
          fontSize: 10,
          margin: 4,
          background: '#ffffff',
          lineColor: '#000000',
        })
      } catch {}
    }
    QRCode.toDataURL(buildProductQRText(product, shop), { width: 120, margin: 1, errorCorrectionLevel: 'M' })
      .then(setQrUrl)
      .catch(() => {})
  }, [code, product, shop])

  return (
    <div className="bg-white border border-stone-300 rounded-md p-2.5 flex flex-col justify-between text-stone-900 shadow-sm print:shadow-none print:border-stone-400" style={{ width: '228px', minHeight: '148px', pageBreakInside: 'avoid' }}>
      <div className="flex items-start justify-between gap-1.5 border-b border-stone-200 pb-1">
        <div className="min-w-0 flex-1">
          <div className="text-[9px] font-bold tracking-wider uppercase" style={{ color: '#6B1A1A' }}>
            {s.name}
          </div>
          <div className="text-[8px] text-stone-500 truncate">{s.address}, {s.city}</div>
          <div className="text-[11px] font-bold leading-tight truncate mt-0.5" title={product.name}>
            {product.name}
          </div>
          <div className="text-[9px] text-stone-500 truncate">
            {[product.categories?.name, product.fabric, product.color].filter(Boolean).join(' • ') || product.sku}
          </div>
        </div>
        {qrUrl && (
          <img src={qrUrl} alt="QR" className="w-12 h-12 flex-shrink-0 border border-stone-100" />
        )}
      </div>

      <div className="flex items-baseline justify-between my-1">
        <div>
          {discountPct > 0 && mrp > selling ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] text-stone-400 line-through">{formatCurrency(mrp)}</span>
              <span className="text-[8px] font-bold px-1 rounded bg-red-100 text-red-700">{discountPct}% OFF</span>
            </div>
          ) : (
            <span className="text-[9px] text-stone-500">MRP</span>
          )}
        </div>
        <div className="text-sm font-extrabold" style={{ color: '#6B1A1A' }}>
          {formatCurrency(selling)}
        </div>
      </div>

      <div className="flex justify-center overflow-hidden bg-white">
        <svg ref={svgRef} className="max-w-full h-11" />
      </div>
    </div>
  )
}

async function generateBarcodeDataUrl(code: string): Promise<string> {
  const canvas = document.createElement('canvas')
  JsBarcode(canvas, code, {
    format: 'CODE128',
    width: 2.2,
    height: 52,
    displayValue: true,
    fontSize: 13,
    margin: 6,
    background: '#ffffff',
    lineColor: '#000000',
  })
  return canvas.toDataURL('image/png')
}

export async function downloadStickersPDF(items: StickerPrintItem[], mode: 'a4' | 'thermal', shop?: ShopInfo) {
  const expanded: Product[] = []
  for (const item of items) {
    const count = Math.max(1, Math.min(500, item.copies || 1))
    for (let i = 0; i < count; i++) expanded.push(item.product)
  }
  if (expanded.length === 0) return

  const s = resolveShop(shop)
  const assetCache: Record<string, { barImg: string; qrImg: string }> = {}
  for (const p of items.map(i => i.product)) {
    if (assetCache[p.id]) continue
    const code = p.barcode || p.sku || p.id.slice(0, 10)
    const barImg = await generateBarcodeDataUrl(code)
    const qrImg = await QRCode.toDataURL(buildProductQRText(p, shop), {
      width: 160,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
    assetCache[p.id] = { barImg, qrImg }
  }

  if (mode === 'thermal') {
    const doc = new jsPDF({ unit: 'mm', format: [50, 32], orientation: 'landscape' })
    expanded.forEach((p, idx) => {
      if (idx > 0) doc.addPage([50, 32], 'landscape')
      const { mrp, selling, discountPct } = getStickerPricing(p)
      const { barImg, qrImg } = assetCache[p.id]

      doc.setFontSize(6.5)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(107, 26, 26)
      doc.text(s.name, 2, 3.6)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(4.8)
      doc.setTextColor(90, 90, 90)
      doc.text(`${s.address}, ${s.city}`.slice(0, 32), 2, 6)

      doc.setTextColor(20, 20, 20)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.2)
      doc.text(p.name.slice(0, 23), 2, 9.2)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(5.5)
      const sub = [p.categories?.name, p.color].filter(Boolean).join(' / ').slice(0, 25)
      if (sub) doc.text(sub, 2, 11.7)

      if (discountPct > 0 && mrp > selling) {
        doc.setFontSize(5.8)
        doc.text(`MRP: Rs.${mrp.toFixed(0)} (${discountPct}% OFF)`, 2, 14.5)
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.2)
      doc.text(`Rs.${selling.toFixed(2)}`, 2, 18)

      doc.addImage(qrImg, 'PNG', 36.5, 2, 11.5, 11.5)
      doc.addImage(barImg, 'PNG', 2, 19.2, 46, 11.5)
    })
    doc.save('khushi-sarees-thermal-stickers.pdf')
    return
  }

  // A4 Sticker Sheet (3 cols x 7 rows = 21 labels per page)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const cols = 3
  const rows = 7
  const perPage = cols * rows
  const w = 63
  const h = 38
  const marginX = 8
  const marginY = 12
  const gapX = 2.5
  const gapY = 2

  expanded.forEach((p, idx) => {
    if (idx > 0 && idx % perPage === 0) doc.addPage()
    const pos = idx % perPage
    const col = pos % cols
    const row = Math.floor(pos / cols)
    const x = marginX + col * (w + gapX)
    const y = marginY + row * (h + gapY)
    const { mrp, selling, discountPct } = getStickerPricing(p)
    const { barImg, qrImg } = assetCache[p.id]

    doc.setDrawColor(210, 205, 195)
    doc.roundedRect(x, y, w, h, 1.5, 1.5)

    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(107, 26, 26)
    doc.text(s.name, x + 2.5, y + 4.2)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.2)
    doc.setTextColor(95, 95, 95)
    doc.text(`${s.address}, ${s.city}`.slice(0, 34), x + 2.5, y + 6.8)

    doc.setTextColor(20, 20, 20)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.text(p.name.slice(0, 25), x + 2.5, y + 10.2)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6)
    const sub = [p.categories?.name, p.fabric, p.color].filter(Boolean).join(' • ').slice(0, 28)
    if (sub) doc.text(sub, x + 2.5, y + 13.2)

    if (discountPct > 0 && mrp > selling) {
      doc.setFontSize(6.2)
      doc.setTextColor(120, 120, 120)
      doc.text(`Before Disc: Rs.${mrp.toFixed(0)} (-${discountPct}%)`, x + 2.5, y + 16.5)
    }

    doc.setTextColor(107, 26, 26)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text(`Price: Rs.${selling.toFixed(2)}`, x + 2.5, y + 20.5)

    doc.addImage(qrImg, 'PNG', x + w - 15.5, y + 2.5, 13, 13)
    doc.addImage(barImg, 'PNG', x + 3, y + 22, w - 6, 14)
  })

  doc.save('khushi-sarees-barcode-sheet-a4.pdf')
}
