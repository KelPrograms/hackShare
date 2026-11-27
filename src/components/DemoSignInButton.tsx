'use client'
import { useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase-browser'

/** "Try as demo user": signs in as the seeded demo student so a visitor can explore without signing up. */
export function DemoSignInButton({ className = 'btn-secondary' }: { className?: string }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onClick() {
    setError(null)
    setBusy(true)
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email: process.env.NEXT_PUBLIC_DEMO_EMAIL as string,
      password: process.env.NEXT_PUBLIC_DEMO_PASSWORD as string,
    })
    if (error) {
      setBusy(false)
      setError(error.message)
      return
    }
    // Full page load so the nav (a Server Component in the layout) shows the demo user.
    window.location.assign('/hackathons')
  }

  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={onClick} disabled={busy} data-testid="demo-signin" className={className}>
        {busy ? 'Signing in…' : 'Try as demo user'}
      </button>
      {error && (
        <p role="alert" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
    </div>
  )
}
