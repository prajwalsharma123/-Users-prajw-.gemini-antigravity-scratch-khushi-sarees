import { createLocalDb } from '@/lib/local-db'

export async function createClient() {
  return createLocalDb()
}
