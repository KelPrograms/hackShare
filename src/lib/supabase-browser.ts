'use client'
import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

// The browser talks to Supabase only for sign-in and (from F5) Realtime chat. All data goes through our API routes.
// createBrowserClient stores the session in cookies, so Server Components and API routes see the same sign-in.
let client: SupabaseClient | null = null

/** One shared browser Supabase client (creating several would open several Realtime sockets). */
export function supabaseBrowser(): SupabaseClient {
  client ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
  )
  return client
}
