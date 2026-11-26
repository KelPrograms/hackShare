'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { apiFetch, ApiClientError } from './apiFetch'

/**
 * Runs a write (POST/PATCH/DELETE) against our API, keeps a busy flag and the server's error message,
 * and refreshes the Server Components on success so lists and the nav's inbox count update.
 */
export function useApiAction() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(path: string, init: { method: string; body?: unknown }): Promise<T | undefined> {
    setBusy(true)
    setError(null)
    try {
      const result = await apiFetch<T>(path, init)
      router.refresh()
      return result
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Something went wrong. Try again.')
      return undefined
    } finally {
      setBusy(false)
    }
  }

  return { run, busy, error }
}
