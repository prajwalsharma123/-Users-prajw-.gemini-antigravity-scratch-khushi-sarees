'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Customer, Product, PaymentMethod } from '@/lib/types'
import { formatCurrency } from '@/lib/utils'
import {
  findBestProductMatches,
  getAISuggestions,
  parseAICommand,
  playPosSound,
  speakQuick,
} from '@/lib/pos-ai'
import {
  Plus,
  Trash2,
  ArrowLeft,
  QrCode,
  Camera,
  X,
  CheckCircle2,
  Volume2,
  Upload,
  Sparkles,
  Mic,
  MicOff,
  Zap,
  AlertTriangle,
  MessageCircle,
} from 'lucide-react'
import Link from 'next/link'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { DecodeHintType } from '@zxing/library'

interface LineItem {
  product_id: string
  product_name: string
  barcode?: string
  mrp: number
  purchase_price?: number
  quantity: number
  unit_price: number
  discount_percent: number
  gst_rate: number
}

export default function NewSalePage() {
  const router = useRouter()
  const scanInputRef = useRef<HTMLInputElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const productsRef = useRef<Product[]>([])
  const lastScanTimeRef = useRef<{ code: string; at: number }>({ code: '', at: 0 })

  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  useEffect(() => { productsRef.current = products }, [products])

  const [customerId, setCustomerId] = useState('')
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0])
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [paidAmount, setPaidAmount] = useState<string>('')
  const [promisedPaymentDate, setPromisedPaymentDate] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [scanCode, setScanCode] = useState('')
  const [lastScanned, setLastScanned] = useState<Product | null>(null)
  const [scanMsg, setScanMsg] = useState('')
  const [scanEngineLabel, setScanEngineLabel] = useState('')
  const [cameraOpen, setCameraOpen] = useState(false)
  const [scanVoice, setScanVoice] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)

  // AI Quick Command & Voice Billing state
  const [aiQuery, setAiQuery] = useState('')
  const [aiMsg, setAiMsg] = useState('')
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<any>(null)

  const [items, setItems] = useState<LineItem[]>([
    { product_id: '', product_name: '', mrp: 0, quantity: 1, unit_price: 0, discount_percent: 0, gst_rate: 5 }
  ])
  const [saving, setSaving] = useState(false)
  const [autoSpeakBill, setAutoSpeakBill] = useState(true)
  const [autoWhatsApp, setAutoWhatsApp] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('khushi_auto_speak_bill')
      if (saved !== null) setAutoSpeakBill(saved === '1')
      const sv = localStorage.getItem('khushi_scan_voice')
      if (sv !== null) setScanVoice(sv === '1')
      const wa = localStorage.getItem('khushi_auto_whatsapp_bill')
      if (wa !== null) setAutoWhatsApp(wa === '1')
    } catch {}
    Promise.all([
      fetch('/api/customers').then(r => r.json()),
      fetch('/api/products').then(r => r.json()),
    ]).then(([c, p]) => {
      setCustomers(Array.isArray(c) ? c : [])
      setProducts(Array.isArray(p) ? p : [])
    })
  }, [])

  // Express POS keyboard shortcuts: F2 focus scanner, F4 toggle camera, Ctrl+Enter submit
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'F2') {
        e.preventDefault()
        scanInputRef.current?.focus()
      } else if (e.key === 'F4') {
        e.preventDefault()
        setCameraOpen(v => !v)
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        const form = document.getElementById('pos-sale-form') as HTMLFormElement | null
        form?.requestSubmit()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function applyScannedProduct(prod: Product, qtyToAdd = 1, overrideDisc?: number) {
    setLastScanned(prod)
    setScanMsg(`Added ${qtyToAdd}× ${prod.name} — Price ${formatCurrency(prod.selling_price)}`)
    const mrp = Number(prod.mrp) || Number(prod.selling_price) || 0
    const discPct = overrideDisc !== undefined ? overrideDisc : (Number(prod.discount_percent) || 0)
    const baseRate = mrp > 0 ? mrp : Number(prod.selling_price) || 0

    if (soundEnabled) playPosSound('beep')
    if (scanVoice) speakQuick(`${prod.name}, ${Math.round(Number(prod.selling_price) || 0)} rupees`)

    setItems(prev => {
      const existingIdx = prev.findIndex(i => i.product_id === prod.id)
      if (existingIdx >= 0) {
        return prev.map((it, idx) =>
          idx === existingIdx
            ? {
                ...it,
                quantity: it.quantity + qtyToAdd,
                discount_percent: overrideDisc !== undefined ? overrideDisc : it.discount_percent,
              }
            : it
        )
      }
      const newRow: LineItem = {
        product_id: prod.id,
        product_name: prod.name,
        barcode: prod.barcode || prod.sku,
        mrp,
        purchase_price: Number(prod.purchase_price) || 0,
        quantity: qtyToAdd,
        unit_price: baseRate,
        discount_percent: discPct,
        gst_rate: prod.gst_rate || 0,
      }
      if (prev.length === 1 && !prev[0].product_id && !prev[0].product_name) {
        return [newRow]
      }
      return [...prev, newRow]
    })
  }

  function processRawCode(rawInput: string) {
    let targetCode = rawInput.trim()
    if (!targetCode) return

    const codeLine = targetCode.match(/^Code:\s*(.+)$/im)
    if (codeLine && codeLine[1]) {
      targetCode = codeLine[1].trim()
    } else if (targetCode.startsWith('{')) {
      try {
        const parsed = JSON.parse(targetCode)
        if (parsed.code) targetCode = String(parsed.code)
      } catch {}
    }

    const list = productsRef.current.length > 0 ? productsRef.current : products
    const matches = findBestProductMatches(targetCode, list, 1)
    const match = matches.length > 0 ? matches[0].product : undefined

    if (!match) {
      if (soundEnabled) playPosSound('error')
      if (rawInput.includes('KHUSHI SAREES') && rawInput.includes('Main Road')) {
        setScanMsg('Scanned KHUSHI SAREES Store Info QR (Main Road, Kothur, Hyderabad). Scan a product barcode/QR to add.')
      } else {
        setScanMsg(`No product found for "${targetCode}"`)
      }
      setLastScanned(null)
    } else {
      applyScannedProduct(match)
    }
    setScanCode('')
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      scanInputRef.current?.focus()
    }
  }

  function handleScanSubmit(e: React.FormEvent) {
    e.preventDefault()
    processRawCode(scanCode)
  }

  // Live AI fuzzy dropdown matches while typing in the scanner box
  const liveMatches = useMemo(() => {
    if (!scanCode.trim() || scanCode.trim().length < 2) return []
    return findBestProductMatches(scanCode, products, 5)
  }, [scanCode, products])

  // AI complementary product suggestions based on current bill items
  const aiSuggestions = useMemo(() => {
    return getAISuggestions(items.map(i => i.product_id), products, 4)
  }, [items, products])

  function runAICommand(commandText: string) {
    const trimmed = commandText.trim()
    if (!trimmed) return
    const result = parseAICommand(trimmed, products)
    if (result.paymentMethod) setPaymentMethod(result.paymentMethod)

    if (result.items.length > 0) {
      result.items.forEach(({ product, quantity, discountPercent }) => {
        applyScannedProduct(product, quantity, discountPercent)
      })
      const summary = result.items.map(x => `${x.quantity}× ${x.product.name}`).join(', ')
      setAiMsg(`AI added: ${summary}${result.paymentMethod ? ` • Mode: ${result.paymentMethod.toUpperCase()}` : ''}`)
      setAiQuery('')
    } else if (result.paymentMethod) {
      if (soundEnabled) playPosSound('add')
      setAiMsg(`AI switched payment mode to ${result.paymentMethod.toUpperCase()}`)
      setAiQuery('')
    } else {
      if (soundEnabled) playPosSound('error')
      setAiMsg(`AI could not match "${trimmed}". Try e.g. "2 Banarasi Saree and 1 Kurti cash"`)
    }
  }

  function toggleVoiceMic() {
    if (listening) {
      try { recognitionRef.current?.stop() } catch {}
      setListening(false)
      return
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setAiMsg('Voice recognition requires Chrome or Edge browser.')
      return
    }
    const rec = new SR()
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    recognitionRef.current = rec
    rec.onstart = () => {
      setListening(true)
      setAiMsg('Listening… speak e.g. "2 Banarasi Saree and 1 Kurti UPI"')
    }
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || ''
      setAiQuery(transcript)
      runAICommand(transcript)
    }
    rec.onerror = () => {
      setListening(false)
      setAiMsg('Voice capture stopped or mic permission denied.')
    }
    rec.onend = () => setListening(false)
    rec.start()
  }

  async function handleImageScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    try {
      const hints = new Map()
      hints.set(DecodeHintType.TRY_HARDER, true)
      const reader = new BrowserMultiFormatReader(hints)
      const result = await reader.decodeFromImageUrl(url)
      if (result) {
        processRawCode(result.getText())
      } else {
        setScanMsg('Could not detect any barcode or QR code in that image.')
      }
    } catch {
      setScanMsg('No readable barcode or QR code found in the selected image.')
    } finally {
      URL.revokeObjectURL(url)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Ultra-fast webcam scanner: Native BarcodeDetector first (~5-15ms/frame), ZXing fast fallback
  useEffect(() => {
    if (!cameraOpen) {
      setScanEngineLabel('')
      return
    }
    let controls: { stop: () => void } | null = null
    let stream: MediaStream | null = null
    let rafId = 0
    let cancelled = false

    const triggerScan = (text: string, ms?: number) => {
      const now = Date.now()
      if (lastScanTimeRef.current.code === text && now - lastScanTimeRef.current.at < 1300) return
      lastScanTimeRef.current = { code: text, at: now }
      if (ms !== undefined) setScanEngineLabel(`Native AI Vision • ${ms}ms`)
      processRawCode(text)
    }

    async function startWebcam() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setScanMsg('Webcam requires http://localhost:3000 (or HTTPS).')
        setCameraOpen(false)
        return
      }

      const NativeBD = (window as any).BarcodeDetector
      if (NativeBD) {
        try {
          setScanMsg('Starting high-speed native scanner…')
          const supported = await NativeBD.getSupportedFormats?.().catch(() => [])
          const desired = ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e']
          const formats = Array.isArray(supported) && supported.length > 0
            ? desired.filter(f => supported.includes(f))
            : desired
          const detector = new NativeBD({ formats })
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' },
            audio: false,
          }).catch(() => navigator.mediaDevices.getUserMedia({ video: true, audio: false }))

          if (cancelled || !videoRef.current) return
          videoRef.current.srcObject = stream
          await videoRef.current.play()
          setScanEngineLabel('Native Hardware Engine')
          setScanMsg('Fast Scanner Active — hold barcode or QR code in front of camera.')

          let lastTick = 0
          const loop = async (ts: number) => {
            if (cancelled || !videoRef.current) return
            if (ts - lastTick >= 45 && videoRef.current.readyState >= 2) {
              lastTick = ts
              const t0 = performance.now()
              try {
                const codes = await detector.detect(videoRef.current)
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  triggerScan(codes[0].rawValue, Math.max(1, Math.round(performance.now() - t0)))
                }
              } catch {}
            }
            rafId = requestAnimationFrame(loop)
          }
          rafId = requestAnimationFrame(loop)
          return
        } catch {
          // Fall through to ZXing if native BarcodeDetector fails on this device
        }
      }

      try {
        setScanMsg('Starting fast ZXing webcam scanner…')
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 60 })
        if (!videoRef.current || cancelled) return
        setScanEngineLabel('ZXing Fast Engine')
        const onResult = (result: any) => {
          if (!result || cancelled) return
          triggerScan(result.getText())
        }
        try {
          controls = await reader.decodeFromConstraints(
            { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' } },
            videoRef.current,
            onResult
          )
        } catch {
          controls = await reader.decodeFromConstraints({ video: true }, videoRef.current, onResult)
        }
        if (!cancelled) {
          setScanMsg('Webcam active — hold barcode or QR code 15–25 cm from camera.')
        }
      } catch (err: any) {
        if (!cancelled) {
          setScanMsg(err?.message || 'Unable to start laptop webcam. Please allow camera permission.')
          setCameraOpen(false)
        }
      }
    }

    startWebcam()
    return () => {
      cancelled = true
      if (rafId) cancelAnimationFrame(rafId)
      try { controls?.stop() } catch {}
      if (stream) {
        stream.getTracks().forEach(t => t.stop())
      }
    }
  }, [cameraOpen])

  function selectProduct(idx: number, productId: string) {
    const prod = products.find(p => p.id === productId)
    const next = [...items]
    if (prod) {
      const mrp = Number(prod.mrp) || Number(prod.selling_price) || 0
      next[idx] = {
        ...next[idx],
        product_id: prod.id,
        product_name: prod.name,
        barcode: prod.barcode || prod.sku,
        mrp,
        purchase_price: Number(prod.purchase_price) || 0,
        unit_price: mrp > 0 ? mrp : prod.selling_price,
        discount_percent: prod.discount_percent || 0,
        gst_rate: prod.gst_rate || 0,
      }
      if (soundEnabled) playPosSound('add')
    } else {
      next[idx] = { ...next[idx], product_id: '', product_name: '', mrp: 0, purchase_price: 0 }
    }
    setItems(next)
  }

  function updateItem(idx: number, field: keyof LineItem, val: string | number) {
    const next = [...items]
    next[idx] = { ...next[idx], [field]: val }
    setItems(next)
  }

  function addItem() {
    setItems([...items, { product_id: '', product_name: '', mrp: 0, quantity: 1, unit_price: 0, discount_percent: 0, gst_rate: 5 }])
  }

  function removeItem(idx: number) {
    if (items.length === 1) {
      setItems([{ product_id: '', product_name: '', mrp: 0, quantity: 1, unit_price: 0, discount_percent: 0, gst_rate: 5 }])
      return
    }
    setItems(items.filter((_, i) => i !== idx))
  }

  const computedItems = items.map(item => {
    const gross = item.quantity * item.unit_price
    const discount_amount = (gross * item.discount_percent) / 100
    const taxable = gross - discount_amount
    const gst_amount = (taxable * item.gst_rate) / 100
    const total_amount = taxable + gst_amount
    const effectiveUnit = item.quantity > 0 ? taxable / item.quantity : 0
    const lowMargin = Boolean(item.purchase_price && item.purchase_price > 0 && effectiveUnit < item.purchase_price)
    return { ...item, discount_amount, gst_amount, total_amount, lowMargin }
  })

  const subtotal = computedItems.reduce((s, i) => s + (i.quantity * i.unit_price), 0)
  const totalDiscount = computedItems.reduce((s, i) => s + i.discount_amount, 0)
  const totalGst = computedItems.reduce((s, i) => s + i.gst_amount, 0)
  const grandTotal = subtotal - totalDiscount + totalGst
  const effectivePaid = paidAmount === '' ? (paymentMethod === 'credit' ? 0 : grandTotal) : parseFloat(paidAmount) || 0
  const outstanding = Math.max(0, grandTotal - effectivePaid)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validItems = computedItems.filter(i => i.product_name.trim() && i.quantity > 0)
    if (validItems.length === 0) {
      if (soundEnabled) playPosSound('error')
      setError('Please scan or add at least one product item.')
      return
    }
    if (paymentMethod === 'credit' && !customerId) {
      if (soundEnabled) playPosSound('error')
      setError('Please select a customer for credit sales.')
      return
    }

    setSaving(true)
    setError('')
    const res = await fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: customerId || null,
        sale_date: saleDate,
        payment_method: paymentMethod,
        paid_amount: effectivePaid,
        discount_amount: totalDiscount,
        gst_amount: totalGst,
        promised_payment_date: promisedPaymentDate || null,
        notes,
        items: validItems,
      }),
    })

    if (!res.ok) {
      if (soundEnabled) playPosSound('error')
      const err = await res.json().catch(() => ({}))
      setError(err.error || 'Failed to create sale')
      setSaving(false)
      return
    }
    const created = await res.json()
    if (soundEnabled) playPosSound('checkout')
    try {
      localStorage.setItem('khushi_auto_speak_bill', autoSpeakBill ? '1' : '0')
      localStorage.setItem('khushi_scan_voice', scanVoice ? '1' : '0')
      localStorage.setItem('khushi_auto_whatsapp_bill', autoWhatsApp ? '1' : '0')
    } catch {}
    router.push(autoWhatsApp ? `/sales/${created.id}?whatsapp=1` : `/sales/${created.id}`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/sales" className="p-2 rounded-lg hover:bg-stone-200/60">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: '#6B1A1A' }}>
              <Zap size={20} style={{ color: '#C5A059' }} />
              Express AI POS Billing &amp; Fast Scanner
            </h1>
            <p className="text-xs text-stone-500">
              Shortcuts: <kbd className="px-1.5 py-0.5 bg-stone-100 rounded border">F2</kbd> Scanner •{' '}
              <kbd className="px-1.5 py-0.5 bg-stone-100 rounded border">F4</kbd> Webcam •{' '}
              <kbd className="px-1.5 py-0.5 bg-stone-100 rounded border">Ctrl+Enter</kbd> Save Bill
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-stone-200" style={{ marginBottom: 0 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={soundEnabled} onChange={e => setSoundEnabled(e.target.checked)} />
            Sound Beeps
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-stone-200" style={{ marginBottom: 0 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={scanVoice} onChange={e => setScanVoice(e.target.checked)} />
            <Volume2 size={13} style={{ color: '#6B1A1A' }} /> Scan Voice
          </label>
        </div>
      </div>

      {/* Barcode / QR POS Scanner Bar + Live AI Fuzzy Search */}
      <div className="card p-4 space-y-3" style={{ borderLeft: '4px solid #6B1A1A' }}>
        <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
          <div className="flex-1 relative">
            <label className="flex items-center gap-1.5 font-semibold" style={{ color: '#6B1A1A' }}>
              <QrCode size={15} /> Fast Scan Barcode / QR or Type Name / SKU (F2)
            </label>
            <input
              ref={scanInputRef}
              value={scanCode}
              onChange={e => setScanCode(e.target.value)}
              placeholder="Scan barcode, or type e.g. 'banarasi' for instant AI match…"
            />
            {liveMatches.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-stone-200 rounded-xl shadow-lg z-30 divide-y divide-stone-100 overflow-hidden">
                {liveMatches.map(({ product, score }) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => {
                      applyScannedProduct(product)
                      setScanCode('')
                      scanInputRef.current?.focus()
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#FAF6F0] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#2C1810]">{product.name}</span>
                      <span className="ml-2 text-stone-400">[{product.barcode || product.sku}]</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-700 font-semibold">{formatCurrency(product.selling_price)}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">{score}% match</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="submit" className="btn-primary h-[38px]">Scan &amp; Add</button>
          <button type="button" onClick={() => setCameraOpen(v => !v)} className="btn-secondary h-[38px] flex items-center justify-center gap-1.5">
            <Camera size={15} /> {cameraOpen ? 'Stop Webcam' : 'Fast Webcam (F4)'}
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-secondary h-[38px] flex items-center justify-center gap-1.5">
            <Upload size={15} /> Scan Image
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageScan} />
        </form>

        {/* AI Voice / Natural Command Billing Bar */}
        <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0" style={{ color: '#6B1A1A' }}>
            <Sparkles size={14} style={{ color: '#C5A059' }} /> AI Voice / Quick Command:
          </div>
          <input
            value={aiQuery}
            onChange={e => setAiQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                runAICommand(aiQuery)
              }
            }}
            placeholder='Try: "2 Banarasi Saree and 1 Kurti 10% discount UPI"'
            className="flex-1 text-xs"
          />
          <button
            type="button"
            onClick={() => runAICommand(aiQuery)}
            className="btn-secondary h-[34px] text-xs flex items-center justify-center gap-1"
          >
            <Sparkles size={13} /> AI Add
          </button>
          <button
            type="button"
            onClick={toggleVoiceMic}
            className={`h-[34px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border ${
              listening ? 'bg-red-600 text-white border-red-600 animate-pulse' : 'bg-[#FAF6F0] text-[#6B1A1A] border-[#C5A059]'
            }`}
          >
            {listening ? <MicOff size={13} /> : <Mic size={13} />}
            {listening ? 'Stop Mic' : 'Speak Order'}
          </button>
        </div>

        {aiMsg && (
          <div className="px-3 py-1.5 rounded-lg bg-[#FAF7F0] border border-[#E6DCD2] text-xs text-[#6B1A1A] flex items-center justify-between">
            <span>{aiMsg}</span>
            <button type="button" onClick={() => setAiMsg('')}><X size={13} /></button>
          </div>
        )}

        {cameraOpen && (
          <div className="space-y-1.5">
            <div className="relative bg-black rounded-lg overflow-hidden max-w-md border-2" style={{ borderColor: '#6B1A1A' }}>
              <video ref={videoRef} className="w-full h-56 object-cover" muted playsInline />
              <button type="button" onClick={() => setCameraOpen(false)} className="absolute top-2 right-2 bg-white/90 rounded-full p-1">
                <X size={16} />
              </button>
              <div className="absolute bottom-2 left-2 bg-black/75 text-white text-[11px] px-2 py-0.5 rounded flex items-center gap-1.5">
                <Zap size={11} className="text-amber-300" />
                {scanEngineLabel || 'Starting fast camera…'}
              </div>
            </div>
          </div>
        )}

        {scanMsg && (
          <div className={`p-2.5 rounded-lg text-xs flex items-center justify-between ${lastScanned ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
            <span className="flex items-center gap-1.5 font-medium">
              {lastScanned && <CheckCircle2 size={14} />}
              {scanMsg}
            </span>
            {lastScanned && (
              <span className="text-stone-500">Stock left: <strong>{lastScanned.current_stock}</strong></span>
            )}
          </div>
        )}

        {/* AI Smart Upsell / Complementary Add-on Chips */}
        {aiSuggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-stone-500 flex items-center gap-1">
              <Sparkles size={12} style={{ color: '#C5A059' }} /> AI Quick Add:
            </span>
            {aiSuggestions.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyScannedProduct(p)}
                className="px-2.5 py-1 rounded-full text-[11px] bg-[#FAF6F0] hover:bg-[#EFE6DB] border border-[#E6DCD2] text-[#6B1A1A] font-medium transition-colors"
              >
                + {p.name} ({formatCurrency(p.selling_price)})
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      <form id="pos-sale-form" onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label>Customer</label>
              <select value={customerId} onChange={e => setCustomerId(e.target.value)}>
                <option value="">Walk-in Customer</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Invoice Date *</label>
              <input type="date" required value={saleDate} onChange={e => setSaleDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label>Payment Method *</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {([
                ['cash', 'Cash'],
                ['upi', 'UPI'],
                ['bank', 'Bank Transfer'],
                ['credit', 'Credit (Pay Later)'],
                ['mixed', 'Partial / Mixed'],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(val)
                    if (val === 'credit') setPaidAmount('0')
                    else setPaidAmount('')
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${paymentMethod === val ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {(paymentMethod === 'credit' || outstanding > 0) && (
              <div className="mt-2.5 p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 border" style={{ background: '#FAF7F0', borderColor: '#D4AF37', color: '#6B1A1A' }}>
                <QrCode size={15} />
                Credit / Balance Due Bill: Your PhonePe UPI Payment QR code will automatically appear at the top of this A4 &amp; Thermal bill so the customer can scan &amp; pay anytime.
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold" style={{ color: '#6B1A1A' }}>Bill Items</h2>
            <button type="button" onClick={addItem} className="btn-secondary flex items-center gap-1 text-xs">
              <Plus size={14} /> Add Row
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header text-left">
                  <th className="px-3 py-2 min-w-[200px]">Product</th>
                  <th className="px-3 py-2 w-20">Qty</th>
                  <th className="px-3 py-2 w-28">MRP / Rate (₹)</th>
                  <th className="px-3 py-2 w-24">Disc (%)</th>
                  <th className="px-3 py-2 w-24">GST (%)</th>
                  <th className="px-3 py-2 text-right w-32">After Disc Total</th>
                  <th className="px-3 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-2">
                      <select value={item.product_id} onChange={e => selectProduct(idx, e.target.value)}>
                        <option value="">-- Select Product --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} [{p.barcode || p.sku}] (Stock: {p.current_stock}) - {formatCurrency(p.selling_price)}
                          </option>
                        ))}
                      </select>
                      {!item.product_id && (
                        <input
                          className="mt-1"
                          placeholder="Or type custom item name (Pant, T-Shirt…)"
                          value={item.product_name}
                          onChange={e => updateItem(idx, 'product_name', e.target.value)}
                        />
                      )}
                      {computedItems[idx].lowMargin && (
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                          <AlertTriangle size={12} /> AI Margin Alert: Below purchase cost ({formatCurrency(item.purchase_price || 0)})
                        </div>
                      )}
                    </td>
                    <td className="p-2">
                      <input type="number" min="1" value={item.quantity} onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} />
                    </td>
                    <td className="p-2">
                      <input type="number" step="0.01" min="0" value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} />
                    </td>
                    <td className="p-2">
                      <input type="number" step="0.1" min="0" max="100" value={item.discount_percent} onChange={e => updateItem(idx, 'discount_percent', parseFloat(e.target.value) || 0)} />
                    </td>
                    <td className="p-2">
                      <select value={item.gst_rate} onChange={e => updateItem(idx, 'gst_rate', parseFloat(e.target.value))}>
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={12}>12%</option>
                        <option value={18}>18%</option>
                      </select>
                    </td>
                    <td className="p-2 text-right font-semibold">
                      {formatCurrency(computedItems[idx].total_amount)}
                    </td>
                    <td className="p-2 text-center">
                      <button type="button" onClick={() => removeItem(idx)} className="p-1 text-red-500 hover:bg-red-50 rounded">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary & Payment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card p-5 space-y-4">
            <h2 className="font-semibold" style={{ color: '#6B1A1A' }}>Payment &amp; Notes</h2>
            <div>
              <label>Amount Received Now (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder={grandTotal.toFixed(2)}
                value={paidAmount}
                onChange={e => setPaidAmount(e.target.value)}
              />
              <p className="text-xs text-stone-400 mt-1">Leave blank for full payment (unless Credit is selected)</p>
            </div>
            {(paymentMethod === 'credit' || outstanding > 0) && (
              <div>
                <label>Promised Payment Date (Customer Will Pay On)</label>
                <input
                  type="date"
                  value={promisedPaymentDate}
                  onChange={e => setPromisedPaymentDate(e.target.value)}
                />
                <p className="text-xs text-stone-400 mt-1">Included in credit bill &amp; WhatsApp/SMS payment reminders</p>
              </div>
            )}
            <div>
              <label>Notes</label>
              <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Delivery remarks, gift wrapping, etc." />
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h2 className="font-semibold" style={{ color: '#6B1A1A' }}>Invoice Summary</h2>
            <div className="flex justify-between text-sm text-stone-600">
              <span>Before Discount (Subtotal)</span><span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-600">
              <span>Discount</span><span className="text-red-600">-{formatCurrency(totalDiscount)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-600">
              <span>GST</span><span>{formatCurrency(totalGst)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold pt-2 border-t" style={{ color: '#6B1A1A' }}>
              <span>Grand Total (After Discount)</span><span>{formatCurrency(grandTotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-green-700">
              <span>Amount Received</span><span>{formatCurrency(effectivePaid)}</span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-red-600">
              <span>Balance Due</span><span>{formatCurrency(outstanding)}</span>
            </div>

            <label className="flex items-center gap-2 text-xs text-stone-700 pt-2 cursor-pointer" style={{ marginBottom: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={autoSpeakBill}
                onChange={e => setAutoSpeakBill(e.target.checked)}
              />
              <Volume2 size={14} style={{ color: '#6B1A1A' }} />
              Speak bill voice announcement after generating bill
            </label>

            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer" style={{ marginBottom: 0 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={autoWhatsApp}
                onChange={e => setAutoWhatsApp(e.target.checked)}
              />
              <MessageCircle size={14} className="text-green-600" />
              Direct share bill to customer on WhatsApp after saving
            </label>

            <button type="submit" disabled={saving} className="btn-primary w-full mt-4" style={{ width: '100%' }}>
              {saving ? 'Creating Invoice…' : 'Save & Generate Bill (Ctrl+Enter)'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
