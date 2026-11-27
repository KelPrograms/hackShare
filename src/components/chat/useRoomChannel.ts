'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { CHAT_LIMITS, type Message, type RoomParticipant } from '@/shared/api/chat'
import { apiFetch } from '../apiFetch'

type Me = { id: string; name: string }
type Initial = { messages: Message[]; participants: RoomParticipant[] } // messages: the latest page, any order

// A row as Realtime delivers it: the table's snake_case columns, without the sender's name.
type MessageRow = { id: number; room_id: string; sender_id: string; body: string; created_at: string }

const TYPING_EVERY_MS = 2000 // send "typing" at most this often
const TYPING_HIDE_MS = 3000 // forget a typist this long after their last event
const CATCH_UP_RETRIES_MS = [1000, 2000, 4000] // back-off between retries of a failed catch-up

/** Adds messages, dropping duplicates by id (the POST reply, the Realtime echo and catch-up can overlap). */
function mergeById(current: Message[], incoming: Message[]): Message[] {
  if (incoming.length === 0) return current
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of incoming) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

/**
 * Live state for one chat room over a single private Realtime channel `room:<id>`:
 * new messages (Postgres Changes), who's typing (Broadcast) and who's online (Presence).
 * Messages are kept oldest → newest.
 */
export function useRoomChannel(roomId: string, me: Me, initial: Initial) {
  const [messages, setMessages] = useState<Message[]>(() => mergeById([], initial.messages))
  const [hasOlder, setHasOlder] = useState(initial.messages.length >= CHAT_LIMITS.pageSize)
  const [online, setOnline] = useState<Me[]>([])
  const [typingUntil, setTypingUntil] = useState<Record<string, number>>({}) // name → hide time
  const [now, setNow] = useState(() => Date.now())

  const channelRef = useRef<RealtimeChannel | null>(null)
  const lastTypingSent = useRef(0)
  // The catch-up cursor: the highest id we know we have *everything* up to. Only pages fetched from the API move
  // it (starting from the server-rendered page). Live inserts don't: if a catch-up fails and a live message then
  // arrives, the retry must still fetch the gap before it. Messages fetched twice are dropped by mergeById.
  const catchUpCursorRef = useRef(Math.max(0, ...initial.messages.map((m) => m.id)))
  // Refs so the Realtime callbacks (set up once per room) always see current values.
  const namesRef = useRef(new Map(initial.participants.map((p) => [p.id, p.displayName])))

  const add = useCallback((incoming: Message[]) => setMessages((cur) => mergeById(cur, incoming)), [])

  const aliveRef = useRef(true) // false once the room unmounts, so pending retries stop
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  // Fetch everything newer than the last message we hold (after a reconnect, missed messages come from here).
  // A failed request is not "nothing new": the cursor stays put and the request is retried after 1, 2, then 4 s.
  const catchUp = useCallback(async () => {
    let failures = 0
    while (aliveRef.current) {
      const after = catchUpCursorRef.current
      let page: Message[]
      try {
        page = await apiFetch<Message[]>(`/api/rooms/${roomId}/messages?after=${after}&limit=${CHAT_LIMITS.maxPageSize}`)
      } catch {
        if (failures >= CATCH_UP_RETRIES_MS.length) return // give up until the next reconnect / 'online' event
        await new Promise((r) => setTimeout(r, CATCH_UP_RETRIES_MS[failures++]))
        continue
      }
      add(page)
      if (page.length > 0) catchUpCursorRef.current = Math.max(catchUpCursorRef.current, page[page.length - 1].id)
      if (page.length < CHAT_LIMITS.maxPageSize) return
    }
  }, [roomId, add])

  useEffect(() => {
    const supabase = supabaseBrowser()
    let cancelled = false
    const channel = supabase.channel(`room:${roomId}`, {
      config: { private: true, presence: { key: me.id } },
    })
    channelRef.current = channel

    channel
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as MessageRow
          const senderName = namesRef.current.get(row.sender_id) ?? 'Someone'
          add([{ id: Number(row.id), roomId: row.room_id, senderId: row.sender_id, senderName, body: row.body, createdAt: row.created_at }])
          // Someone who just sent a message has stopped typing.
          setTypingUntil(({ [senderName]: _gone, ...rest }) => rest)
        },
      )
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const p = payload as Me
        if (p.id === me.id) return
        setTypingUntil((cur) => ({ ...cur, [p.name]: Date.now() + TYPING_HIDE_MS }))
      })
      .on('presence', { event: 'sync' }, () => {
        const people = Object.values(channel.presenceState<Me>()).flat()
        setOnline([...new Map(people.map((p) => [p.id, { id: p.id, name: p.name }])).values()])
      })
      // SUBSCRIBED means the channel joined, but Postgres Changes confirm separately a moment later
      // ("Subscribed to PostgreSQL"). A message inserted between the two would be missed by both the stream and a
      // catch-up run at SUBSCRIBED, so catch up again once the stream is really live.
      .on('system', {}, (payload: { extension?: string; status?: string }) => {
        if (payload.extension === 'postgres_changes' && payload.status === 'ok') void catchUp()
      })

    // Private channels authorise with the signed-in user's token, so hand it to Realtime before joining.
    supabase.realtime.setAuth().then(() => {
      if (cancelled) return
      channel.subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        void channel.track({ id: me.id, name: me.name })
        // On the first join this closes the gap since the page rendered; on later joins (reconnects) it fetches
        // whatever arrived while we were offline. mergeById makes repeats harmless.
        void catchUp()
        // Belt and braces for the Postgres-ready gap above, in case that system message never arrives.
        setTimeout(() => void catchUp(), 1500)
      })
    })

    // The browser coming back online also triggers a catch-up, in case the socket rejoin is slow.
    const onOnline = () => void catchUp()
    window.addEventListener('online', onOnline)

    return () => {
      cancelled = true
      window.removeEventListener('online', onOnline)
      channelRef.current = null
      void supabase.removeChannel(channel)
    }
  }, [roomId, me.id, me.name, add, catchUp])

  // Tick while someone is typing so their name disappears TYPING_HIDE_MS after their last event.
  const anyTyping = Object.keys(typingUntil).length > 0
  useEffect(() => {
    if (!anyTyping) return
    const t = setInterval(() => {
      const t0 = Date.now()
      setNow(t0)
      setTypingUntil((cur) => Object.fromEntries(Object.entries(cur).filter(([, until]) => until > t0)))
    }, 500)
    return () => clearInterval(t)
  }, [anyTyping])

  const sendTyping = useCallback(() => {
    const t = Date.now()
    if (t - lastTypingSent.current < TYPING_EVERY_MS) return
    lastTypingSent.current = t
    void channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { id: me.id, name: me.name } })
  }, [me.id, me.name])

  const loadOlder = useCallback(async () => {
    const oldest = messages[0]?.id
    if (oldest === undefined) return
    const page = await apiFetch<Message[]>(`/api/rooms/${roomId}/messages?before=${oldest}&limit=${CHAT_LIMITS.pageSize}`)
    add(page)
    setHasOlder(page.length >= CHAT_LIMITS.pageSize)
  }, [messages, roomId, add])

  const typing = Object.entries(typingUntil)
    .filter(([, until]) => until > now)
    .map(([name]) => name)

  return { messages, online, typing, sendTyping, loadOlder, hasOlder, addMessages: add }
}
