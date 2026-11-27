import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { io } from 'next/cache'
import { createServerClient } from '@supabase/ssr'
import { createClient, type User } from '@supabase/supabase-js'
import type { AuthUser } from '@/shared/api/core'
import { ApiError } from './http'

export type { AuthUser } from '@/shared/api/core'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string

function toAuthUser(user: User | null): AuthUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null
}

function bearerToken(authorization: string | null): string | null {
  const match = authorization?.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : null
}

// API tests send `Authorization: Bearer <access token>` instead of cookies. getUser(token) asks Supabase Auth
// to verify the token, so a forged or expired token is rejected.
async function userFromToken(token: string): Promise<AuthUser | null> {
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.auth.getUser(token)
  return error ? null : toAuthUser(data.user)
}

// Browser sessions live in the @supabase/ssr cookies. cache() runs this once per server request even when
// several Server Components ask for the user.
const userFromCookies = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies()
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        // Server Components can't set cookies; src/proxy.ts refreshes the session there instead.
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options)
        } catch {}
      },
    },
  })
  const { data, error } = await supabase.auth.getUser()
  return error ? null : toAuthUser(data.user)
})

/** The signed-in user, or null. Checks the Bearer header first, then the session cookie. */
export async function getCurrentUser(req?: Request): Promise<AuthUser | null> {
  // The session check reads the clock (token expiry), so keep it out of the prerendered static shell
  // (Next.js 16 Cache Components). io() resolves immediately during a real request.
  if (!req) await io()
  const authorization = req ? req.headers.get('authorization') : (await headers()).get('authorization')
  const token = bearerToken(authorization)
  if (token) return userFromToken(token)
  return userFromCookies()
}

/** The signed-in user; throws ApiError('unauthorized') (401) when signed out. */
export async function requireUser(req?: Request): Promise<AuthUser> {
  const user = await getCurrentUser(req)
  if (!user) throw new ApiError('unauthorized', 'Sign in required')
  return user
}
