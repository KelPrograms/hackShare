'use client'
import { supabaseBrowser } from '@/lib/supabase-browser'

/** Clears the Supabase session cookie, then reloads on the landing page. */
export function SignOutButton() {
  async function onClick() {
    await supabaseBrowser().auth.signOut()
    window.location.assign('/')
  }
  return (
    <button type="button" onClick={onClick} data-testid="nav-signout" className="nav-link">
      Sign out
    </button>
  )
}
