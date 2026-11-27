'use client'
import { useState } from 'react'
import Link from 'next/link'
import { supabaseBrowser } from '@/lib/supabase-browser'

type Mode = 'signin' | 'signup'

// Where each form sends the user once Supabase has set the session cookie.
const NEXT_PAGE: Record<Mode, string> = { signin: '/hackathons', signup: '/profile/edit' }

/** Email + password form for sign-in and sign-up. Talks to Supabase Auth directly from the browser. */
export function AuthForm({ mode }: { mode: Mode }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const supabase = supabaseBrowser()
    let ok = false
    try {
      const { data, error } =
        mode === 'signin'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password })
      if (error || !data.session) {
        setError(error?.message ?? 'Check your email to confirm your account, then sign in.')
        return
      }
      ok = true
      // A full page load (not router.push) so every Server Component, including the nav, re-reads the new cookie.
      window.location.assign(NEXT_PAGE[mode])
    } catch {
      // A thrown error (e.g. the network is down) rather than a returned one.
      setError('Could not reach the sign-in service. Try again.')
    } finally {
      // On success the button stays disabled while the next page loads, so it can't be pressed twice.
      if (!ok) setBusy(false)
    }
  }

  const isSignIn = mode === 'signin'
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          data-testid="signin-email"
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Password
        <input
          type="password"
          required
          minLength={6}
          autoComplete={isSignIn ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          data-testid="signin-password"
          className="input"
        />
      </label>
      {error && (
        <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        data-testid={isSignIn ? 'signin-submit' : 'signup-submit'}
        className="btn-primary"
      >
        {busy ? 'Please wait…' : isSignIn ? 'Sign in' : 'Create account'}
      </button>
      <p className="text-[15px] text-muted">
        {isSignIn ? 'New here? ' : 'Already have an account? '}
        <Link href={isSignIn ? '/signup' : '/signin'} className="link">
          {isSignIn ? 'Create an account' : 'Sign in'}
        </Link>
      </p>
    </form>
  )
}
