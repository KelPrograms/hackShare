'use client'
import { useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase-browser'

/** Clears the Supabase session cookie, then reloads on the landing page. On failure it says so and stays. */
export function SignOutButton() {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onClick() {
    setBusy(true)
    setError(null)
    try {
      const { error } = await supabaseBrowser().auth.signOut()
      if (error) throw error
      window.location.assign('/')
    } catch {
      // Don't pretend: if the session couldn't be cleared, the user is still signed in.
      setError('Sign-out failed. Try again.')
      setBusy(false)
    }
  }

  return (
    <span className="relative inline-flex">
      <button type="button" onClick={onClick} disabled={busy} data-testid="nav-signout" className="nav-link">
        Sign out
      </button>
      {error && (
        <span
          role="alert"
          data-testid="form-error"
          className="absolute top-full right-0 mt-1 rounded-[8px] border border-line bg-card px-3 py-2 text-[13px] whitespace-nowrap text-[#b3261e]"
        >
          {error}
        </span>
      )}
    </span>
  )
}
