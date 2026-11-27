'use client'
import { useEffect, useRef, useState } from 'react'
import type { Message } from '@/shared/api/chat'

type Props = {
  messages: Message[] // oldest → newest
  meId: string
  hasOlder: boolean
  loadOlder: () => Promise<void>
}

const time = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Scrollable message history; sticks to the bottom as new messages arrive. */
export function MessageList({ messages, meId, hasOlder, loadOlder }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const lastId = messages.at(-1)?.id

  // Scroll to the newest message when one arrives (not when older ones are prepended).
  useEffect(() => {
    const box = boxRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [lastId])

  async function onLoadOlder() {
    const box = boxRef.current
    const fromBottom = box ? box.scrollHeight - box.scrollTop : 0
    setLoading(true)
    try {
      await loadOlder()
    } finally {
      setLoading(false)
    }
    // Keep the viewer's place after older messages are added above.
    requestAnimationFrame(() => {
      if (box) box.scrollTop = box.scrollHeight - fromBottom
    })
  }

  return (
    <div ref={boxRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" data-testid="message-list">
      {hasOlder && (
        <button
          type="button"
          onClick={onLoadOlder}
          disabled={loading}
          data-testid="load-older"
          className="btn-secondary self-center"
        >
          {loading ? 'Loading…' : 'Load older messages'}
        </button>
      )}
      {messages.length === 0 && <p className="m-auto text-[15px] text-muted">No messages yet. Say hi!</p>}
      {messages.map((m) => {
        const mine = m.senderId === meId
        return (
          <div
            key={m.id}
            data-testid="message"
            data-message-id={m.id}
            className={`flex max-w-[80%] flex-col gap-0.5 ${mine ? 'self-end items-end' : 'self-start'}`}
          >
            <span className="mono text-muted">
              {mine ? 'You' : m.senderName} · {time.format(new Date(m.createdAt))}
            </span>
            <p
              className={`m-0 whitespace-pre-wrap break-words rounded-[12px] px-3.5 py-2 text-[15px] leading-normal ${
                mine ? 'bg-ink text-bg' : 'bg-surface'
              }`}
            >
              {m.body}
            </p>
          </div>
        )
      })}
    </div>
  )
}
