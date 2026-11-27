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
  const last = messages.at(-1)
  const lastId = last?.id
  const lastIsMine = last?.senderId === meId
  // Is the reader at (or near) the bottom? Updated on scroll; true at first so the room opens on the newest message.
  const nearBottomRef = useRef(true)

  // Follow new messages only when the reader is already at the bottom, or when the new message is their own;
  // someone reading older history is not pulled down. Older pages prepended above don't change lastId.
  useEffect(() => {
    const box = boxRef.current
    if (box && (nearBottomRef.current || lastIsMine)) box.scrollTop = box.scrollHeight
  }, [lastId, lastIsMine])

  async function onLoadOlder() {
    const box = boxRef.current
    // Anchor on the first message the reader can see, and where it sits in the box. Height growth alone would
    // also count a message appended at the bottom meanwhile.
    const boxTop = box?.getBoundingClientRect().top ?? 0
    const anchor = box
      ? [...box.querySelectorAll<HTMLElement>('[data-message-id]')].find((el) => el.getBoundingClientRect().bottom > boxTop)
      : undefined
    const anchorId = anchor?.dataset.messageId
    const offsetBefore = anchor ? anchor.getBoundingClientRect().top - boxTop : 0
    setLoading(true)
    try {
      await loadOlder()
    } finally {
      setLoading(false)
    }
    // Put that message back where it was (from wherever the reader is now: they may have scrolled meanwhile).
    requestAnimationFrame(() => {
      if (!box || !anchorId) return
      const el = box.querySelector<HTMLElement>(`[data-message-id="${anchorId}"]`)
      if (!el) return
      box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - offsetBefore
    })
  }

  return (
    <div
      ref={boxRef}
      onScroll={(e) => {
        const b = e.currentTarget
        nearBottomRef.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80
      }}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
      data-testid="message-list"
    >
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
