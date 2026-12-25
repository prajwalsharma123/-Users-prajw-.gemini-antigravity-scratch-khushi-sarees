import { createLocalDb } from '@/lib/local-db'
import { hashPassword } from '@/lib/auth-server'
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth-edge'
import { NextResponse, NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const { name, email, password } = await req.json()
  const cleanEmail = String(email || '').trim().toLowerCase()
  const cleanName = String(name || '').trim() || 'Shop Owner'

  if (!cleanEmail || !password || String(password).length < 4) {
    return NextResponse.json({ error: 'Valid email and password (min 4 chars) are required.' }, { status: 400 })
  }

  const db = createLocalDb()
  const { data: existing } = await db.from('users').select('id').eq('email', cleanEmail).single()
  if (existing) {
    return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 })
  }

  const { data: user, error } = await db.from('users').insert({
    name: cleanName,
    email: cleanEmail,
    password_hash: hashPassword(String(password)),
    role: 'owner',
  }).select('id,name,email,role').single()

  if (error || !user) {
    return NextResponse.json({ error: error?.message || 'Failed to create user' }, { status: 500 })
  }

  const token = await signSessionToken({ userId: user.id, email: user.email, name: user.name })
  const res = NextResponse.json({ user })
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return res
}
