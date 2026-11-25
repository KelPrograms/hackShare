import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Next.js 16's request hook (formerly middleware.ts). Its only job: keep the Supabase sign-in cookie fresh.
// Server Components can't write cookies, so an expired access token is refreshed here, before rendering.
// It does NOT protect pages: every page and route checks the user itself with getCurrentUser()/requireUser().
export async function proxy(request: NextRequest) {
  // No Supabase auth cookie → nothing to refresh (skips the Auth call for signed-out and Bearer-token requests).
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))
  if (!hasSession) return NextResponse.next({ request })

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet, headers) => {
          // Copy refreshed cookies onto the request (so this render sees them) and the response (so the browser keeps them).
          for (const { name, value } of toSet) request.cookies.set(name, value)
          response = NextResponse.next({ request })
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options)
          // Supabase asks that responses carrying auth cookies are never cached.
          for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value)
        },
      },
    },
  )

  // getUser() verifies the token with Supabase Auth and refreshes it if expired (writing via setAll above).
  await supabase.auth.getUser()

  return response
}

export const config = {
  matcher: [
    // Everything except Next.js internals and static files.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
