'use client'
import { useState } from 'react'
import { CHAT_LIMITS, type Message } from '@/shared/api/chat'
import { apiFetch, ApiClientError } from '../apiFetch'

type Props = {
  roomId: string
  readOnly: boolean
  onTyping: () => void
  onSent: (m: Message) => void
}

/** Message box. Enter sends, Shift+Enter adds a new line. */
export function Composer({ roomId, readOnly, onTyping, onSent }: Props) {
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function send() {
    if (busy || body.trim() === '') return
    setBusy(true)
    setError(null)
    try {
      const m = await apiFetch<Message>(`/api/rooms/${roomId}/messages`, { method: 'POST', body: { body } })
      onSent(m) // shown at once; the Realtime echo of the same id is dropped as a duplicate
      setBody('')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not send. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (readOnly) {
    return (
      <p data-testid="composer-readonly" className="border-t border-zinc-200 p-4 text-sm text-zinc-500 dark:border-zinc-800">
        This conversation is read-only.
      </p>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
      className="flex flex-col gap-1 border-t border-zinc-200 p-3 dark:border-zinc-800"
    >
      <div className="flex items-end gap-2">
        <textarea
          rows={1}
          value={body}
          maxLength={CHAT_LIMITS.body}
          placeholder="Write a message…"
          aria-label="Message"
          onChange={(e) => {
            setBody(e.target.value)
            onTyping()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void send()
            }
          }}
          data-testid="composer-input"
          className="input min-h-10 flex-1 resize-none"
        />
        <button type="submit" disabled={busy || body.trim() === ''} data-testid="composer-send" className="btn-primary">
          Send
        </button>
      </div>
      {error && (
        <p role="alert" data-testid="form-error" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  )
}
