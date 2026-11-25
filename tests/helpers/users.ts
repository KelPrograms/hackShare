import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export type TestUser = { id: string; email: string; password: string; token: string; displayName: string }

function supabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing: is .env.local written?')
  }
  return { url, anonKey }
}

// Creates a brand-new Supabase Auth user (email confirmation is off locally, so signUp returns a session).
// Every user gets a unique email, so tests never collide with each other or with seed data.
export async function createTestUser(name?: string): Promise<TestUser> {
  const { url, anonKey } = supabaseEnv()
  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const uuid = randomUUID()
  const email = `t-${uuid}@test.local`
  const password = `pw-${uuid}`
  const displayName = `${name ?? 'Test'} ${uuid.slice(0, 8)}`

  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw new Error(`signUp failed for ${email}: ${error.message}`)
  if (!data.user || !data.session) throw new Error(`signUp for ${email} returned no session (is email confirmation on?)`)

  return { id: data.user.id, email, password, token: data.session.access_token, displayName }
}
