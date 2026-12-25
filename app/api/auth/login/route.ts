import { createLocalDb } from '@/lib/local-db'
import { verifyPassword } from '@/lib/auth-server'
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth-edge'
import { NextResponse, NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const { email, password } = await req.json()
  const cleanEmail = String(email || '').trim().toLowerCase()

  if (!cleanEmail || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 })
  }

  const db = createLocalDb()
  const { data: user } = await db.from('users').select('*').eq('email', cleanEmail).single()

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 })
  }

  const token = await signSessionToken({ userId: user.id, email: user.email, name: user.name })
  const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } })
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return res
}
