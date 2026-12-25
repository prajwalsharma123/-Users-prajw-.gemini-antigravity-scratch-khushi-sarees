export const SESSION_COOKIE_NAME = 'khushi_session'

function getSecret() {
  return process.env.AUTH_SECRET || 'khushi-sarees-local-erp-secret-key'
}

function toBase64Url(bytes: Uint8Array): string {
  let str = ''
  bytes.forEach(b => { str += String.fromCharCode(b) })
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function getHmacKey() {
  const enc = new TextEncoder()
  return crypto.subtle.importKey(
    'raw',
    enc.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

export interface SessionPayload {
  userId: string
  email: string
  name: string
  exp: number
}

export async function signSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  }
  const enc = new TextEncoder()
  const body = toBase64Url(enc.encode(JSON.stringify(full)))
  const key = await getHmacKey()
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body))
  return `${body}.${toBase64Url(new Uint8Array(sig))}`
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token || !token.includes('.')) return null
  try {
    const [body, sig] = token.split('.')
    const enc = new TextEncoder()
    const key = await getHmacKey()
    const sigBytes = fromBase64Url(sig)
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(body)
    )
    if (!valid) return null
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as SessionPayload
    if (!decoded.exp || decoded.exp < Date.now()) return null
    return decoded
  } catch {
    return null
  }
}
