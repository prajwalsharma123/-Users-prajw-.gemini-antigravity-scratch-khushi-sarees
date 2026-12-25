import { Product, PaymentMethod } from './types'

let sharedAudioCtx: AudioContext | null = null

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (Ctx) sharedAudioCtx = new Ctx()
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

export function playPosSound(type: 'beep' | 'error' | 'add' | 'checkout') {
  try {
    const ctx = getAudioCtx()
    if (!ctx) return
    const now = ctx.currentTime

    const tone = (freq: number, startOffset: number, dur: number, vol: number, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = wave
      osc.frequency.setValueAtTime(freq, now + startOffset)
      gain.gain.setValueAtTime(vol, now + startOffset)
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + startOffset)
      osc.stop(now + startOffset + dur)
    }

    if (type === 'beep') {
      tone(1320, 0, 0.07, 0.1, 'sine')
      tone(1760, 0.06, 0.08, 0.09, 'sine')
    } else if (type === 'add') {
      tone(980, 0, 0.06, 0.08, 'triangle')
    } else if (type === 'error') {
      tone(280, 0, 0.1, 0.1, 'sawtooth')
      tone(220, 0.11, 0.12, 0.1, 'sawtooth')
    } else if (type === 'checkout') {
      tone(880, 0, 0.08, 0.09, 'sine')
      tone(1174, 0.07, 0.08, 0.09, 'sine')
      tone(1568, 0.14, 0.16, 0.1, 'sine')
    }
  } catch {}
}

export function speakQuick(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'en-IN'
    utter.rate = 1.15
    utter.pitch = 1.0
    const voices = window.speechSynthesis.getVoices()
    const enIn = voices.find(v => v.lang.toLowerCase().includes('en-in')) || voices.find(v => v.lang.toLowerCase().startsWith('en'))
    if (enIn) utter.voice = enIn
    window.speechSynthesis.speak(utter)
  } catch {}
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = 0; i <= a.length; i++) dp[i][0] = i
  for (let j = 0; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[a.length][b.length]
}

export function findBestProductMatches(query: string, products: Product[], limit = 5): { product: Product; score: number }[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const qTokens = q.split(/\s+/).filter(Boolean)

  const scored: { product: Product; score: number }[] = []
  for (const p of products) {
    const bc = (p.barcode || '').toLowerCase()
    const sku = (p.sku || '').toLowerCase()
    const name = (p.name || '').toLowerCase()
    const meta = `${p.fabric || ''} ${p.color || ''} ${p.design || ''}`.toLowerCase()

    if (bc === q || sku === q) {
      scored.push({ product: p, score: 100 })
      continue
    }
    if (name === q) {
      scored.push({ product: p, score: 95 })
      continue
    }

    let score = 0
    if (bc && bc.includes(q)) score += 75
    if (sku && sku.includes(q)) score += 70
    if (name.includes(q)) score += 65

    const nameWords = name.split(/\s+/).filter(Boolean)
    let tokenHits = 0
    for (const qt of qTokens) {
      if (name.includes(qt) || meta.includes(qt) || sku.includes(qt)) {
        tokenHits++
      } else {
        const bestDist = nameWords.reduce((min, w) => Math.min(min, levenshtein(qt, w)), 99)
        if (bestDist <= 1 || (qt.length >= 5 && bestDist <= 2)) tokenHits += 0.75
      }
    }
    if (qTokens.length > 0 && tokenHits > 0) {
      score = Math.max(score, Math.round((tokenHits / qTokens.length) * 60))
    }

    if (score >= 25) {
      scored.push({ product: p, score })
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

export interface AICommandResult {
  items: { product: Product; quantity: number; discountPercent?: number }[]
  paymentMethod?: PaymentMethod
  unmatched: string[]
}

export function parseAICommand(raw: string, products: Product[]): AICommandResult {
  let text = raw.trim().toLowerCase()
  let paymentMethod: PaymentMethod | undefined
  let globalDiscount: number | undefined

  if (/\b(upi|phonepe|gpay|paytm)\b/.test(text)) paymentMethod = 'upi'
  else if (/\b(cash)\b/.test(text)) paymentMethod = 'cash'
  else if (/\b(bank|card|neft|rtgs)\b/.test(text)) paymentMethod = 'bank'
  else if (/\b(credit|udhar|later)\b/.test(text)) paymentMethod = 'credit'

  const discMatch = text.match(/(\d+(?:\.\d+)?)\s*%?\s*(?:discount|off|disc)/i) || text.match(/(?:discount|off|disc)\s*(\d+(?:\.\d+)?)\s*%?/i)
  if (discMatch) {
    globalDiscount = Math.min(100, Math.max(0, parseFloat(discMatch[1])))
    text = text.replace(discMatch[0], ' ')
  }

  text = text
    .replace(/\b(add|bill|give|sell|please|payment|pay|via|by|mode|upi|phonepe|gpay|paytm|cash|bank|card|credit|udhar)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const clauses = text.split(/\s*(?:,|and|\+|&)\s*/i).map(c => c.trim()).filter(Boolean)
  const items: { product: Product; quantity: number; discountPercent?: number }[] = []
  const unmatched: string[] = []

  for (const clause of clauses) {
    let qty = 1
    let search = clause
    const qtyPrefix = clause.match(/^(\d+)\s*(?:pcs?|pieces?|x)?\s+(.+)$/i)
    if (qtyPrefix) {
      qty = Math.max(1, parseInt(qtyPrefix[1], 10) || 1)
      search = qtyPrefix[2].trim()
    }
    const matches = findBestProductMatches(search, products, 1)
    if (matches.length > 0 && matches[0].score >= 30) {
      items.push({ product: matches[0].product, quantity: qty, discountPercent: globalDiscount })
    } else if (search) {
      unmatched.push(clause)
    }
  }

  return { items, paymentMethod, unmatched }
}

export function getAISuggestions(cartProductIds: string[], products: Product[], limit = 4): Product[] {
  const inCart = new Set(cartProductIds.filter(Boolean))
  const available = products.filter(p => !inCart.has(p.id) && Number(p.current_stock || 0) > 0)
  if (available.length === 0) return []

  const cartProducts = products.filter(p => inCart.has(p.id))
  const cartText = cartProducts.map(p => `${p.name} ${p.fabric || ''}`).join(' ').toLowerCase()

  const complementaryKeywords = cartText.includes('saree')
    ? ['blouse', 'petticoat', 'fall', 'dupatta', 'kurti', 'silk']
    : ['saree', 'leggings', 'dupatta', 'kurti', 'dress']

  return available
    .map(p => {
      const pText = `${p.name} ${p.fabric || ''} ${p.design || ''}`.toLowerCase()
      let rank = Number(p.current_stock || 0) > 0 ? 1 : 0
      for (const kw of complementaryKeywords) {
        if (pText.includes(kw)) rank += 5
      }
      return { p, rank }
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(x => x.p)
}
