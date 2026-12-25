import { createLocalDb } from '@/lib/local-db'
import { NextResponse } from 'next/server'

export async function GET() {
  const db = createLocalDb()
  const { count } = await db.from('users').select('*', { count: 'exact', head: true })
  return NextResponse.json({ hasUsers: (count || 0) > 0 })
}
