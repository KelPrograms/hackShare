'use client'
import { useEffect, useRef } from 'react'
import type { Message, RoomDetail } from '@/shared/api/chat'
import { apiFetch } from '../apiFetch'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import { useRoomChannel } from './useRoomChannel'

type Props = { room: RoomDetail; me: { id: string; name: string }; initialMessages: Message[] }

/** One open conversation: header with who's online, the messages, the typing line and the composer. */
export function ChatRoom({ room, me, initialMessages }: Props) {
  const { messages, online, typing, sendTyping, loadOlder, hasOlder, addMessages } = useRoomChannel(room.id, me, {
    messages: initialMessages,
    participants: room.participants,
  })

  // Mark the room read when it opens, and again when someone else's message arrives while the tab is visible.
  const lastOtherId = [...messages].reverse().find((m) => m.senderId !== me.id)?.id
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    const markRead = () => {
      if (document.visibilityState !== 'visible') return
      void apiFetch(`/api/rooms/${room.id}/read`, { method: 'POST' }).catch(() => {})
    }
    if (readTimer.current) clearTimeout(readTimer.current)
    readTimer.current = setTimeout(markRead, 300) // batch a burst of messages into one call
    document.addEventListener('visibilitychange', markRead)
    return () => document.removeEventListener('visibilitychange', markRead)
  }, [room.id, lastOtherId])

  const typingLine =
    typing.length === 0 ? null : typing.length === 1 ? `${typing[0]} is typing…` : `${typing.join(', ')} are typing…`

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-col gap-1 border-b border-line px-5 py-4">
        <h1 className="m-0 text-[20px] tracking-[-0.02em]" data-testid="room-title">
          {room.title}
        </h1>
        <p className="m-0 flex flex-wrap items-center gap-x-4 text-[13px] text-muted" data-testid="online-list">
          {online.length === 0 ? (
            <span>Connecting…</span>
          ) : (
            online.map((p) => (
              <span key={p.id} data-testid="online-user" className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                {p.id === me.id ? `${p.name} (you)` : p.name}
              </span>
            ))
          )}
        </p>
      </header>
      <MessageList messages={messages} meId={me.id} hasOlder={hasOlder} loadOlder={loadOlder} />
      <p className="m-0 h-6 px-5 text-[13px] italic text-muted" aria-live="polite">
        {typingLine && <span data-testid="typing-indicator">{typingLine}</span>}
      </p>
      <Composer roomId={room.id} readOnly={room.readOnly} onTyping={sendTyping} onSent={(m) => addMessages([m])} />
    </section>
  )
}
