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
    const sent = body
    setBusy(true)
    setError(null)
    try {
      const m = await apiFetch<Message>(`/api/rooms/${roomId}/messages`, { method: 'POST', body: { body: sent } })
      onSent(m) // shown at once; the Realtime echo of the same id is dropped as a duplicate
      // Clear only if the box still holds what was sent: text typed during a slow send is kept.
      setBody((cur) => (cur === sent ? '' : cur))
    } catch (err) {
      // The draft stays in the box so it can be sent again.
      setError(err instanceof ApiClientError ? err.message : 'Could not send. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (readOnly) {
    return (
      <p data-testid="composer-readonly" className="border-t border-line p-4 text-[15px] text-muted">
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
      className="flex flex-col gap-1 border-t border-line p-3"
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
            // Enter while an IME is composing (Japanese, Chinese, …) confirms the characters; it must not send.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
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
        <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
    </form>
  )
}
