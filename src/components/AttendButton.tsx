'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Hackathon } from '@/shared/api/hackathons'
import { apiFetch, ApiClientError } from './apiFetch'

type Props = { hackathonId: string; attending: boolean; attendeeCount: number }

/** Attendee count plus an attend/leave toggle (POST or DELETE /api/hackathons/:id/attendance). */
export function AttendButton({ hackathonId, attending: initialAttending, attendeeCount: initialCount }: Props) {
  const router = useRouter()
  const [attending, setAttending] = useState(initialAttending)
  const [count, setCount] = useState(initialCount)
  const [error, setError] = useState<{ code: string; message: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function toggle() {
    setError(null)
    setBusy(true)
    try {
      const h = await apiFetch<Hackathon>(`/api/hackathons/${hackathonId}/attendance`, {
        method: attending ? 'DELETE' : 'POST',
      })
      // Use the server's numbers rather than guessing, so the count stays right if others joined meanwhile.
      setAttending(h.attending)
      setCount(h.attendeeCount)
      router.refresh() // re-render Server Components (e.g. the attendee list on the detail page)
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? { code: err.code, message: err.message }
          : { code: 'unknown', message: 'Something went wrong. Try again.' },
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-3">
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          <span data-testid="attendee-count">{count}</span> attending
        </span>
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-pressed={attending}
          data-testid="attend-toggle"
          className={attending ? 'btn-primary' : 'btn-secondary'}
        >
          {attending ? 'Attending ✓' : 'Attend'}
        </button>
      </div>
      {error && (
        <p role="alert" data-testid="form-error" className="text-right text-sm text-red-600">
          {error.message}
          {error.code === 'profile_required' && (
            <>
              {' '}
              <Link href="/profile/edit" className="link">
                Create your profile
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  )
}
