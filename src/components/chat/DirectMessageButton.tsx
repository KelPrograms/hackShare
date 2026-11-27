'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { apiFetch, ApiClientError } from '../apiFetch'

type Props = {
  teamId: string
  candidateId?: string // the owner passes the candidate; the candidate leaves it out
  label: string // "Message owner" or "Message candidate"
}

/** Opens (or creates) the one-on-one room between a team's owner and a candidate, then goes there. */
export function DirectMessageButton({ teamId, candidateId, label }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onClick() {
    setBusy(true)
    setError(null)
    try {
      const { roomId } = await apiFetch<{ roomId: string }>(`/api/teams/${teamId}/direct-room`, {
        method: 'POST',
        body: candidateId ? { candidateId } : {},
      })
      router.push(`/chat/${roomId}`)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not open the conversation.')
      setBusy(false)
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={onClick} disabled={busy} data-testid="message-direct" className="btn-secondary py-1.5">
        {label}
      </button>
      {error && (
        <span role="alert" data-testid="form-error" className="text-xs text-red-600">
          {error}
        </span>
      )}
    </span>
  )
}
