'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { RoomSummary } from '@/shared/api/chat'
import { apiFetch } from '../apiFetch'

const REFRESH_MS = 5000

/**
 * The viewer's rooms, most recent first, with unread counts. Refreshes itself every few seconds
 * (one cheap GET instead of a Realtime channel per room).
 */
export function RoomList({ initialRooms, activeId }: { initialRooms: RoomSummary[]; activeId: string | null }) {
  const [rooms, setRooms] = useState(initialRooms)

  useEffect(() => {
    let stop = false
    // The interval and window focus can overlap. Each request gets a number; a response is applied only if it's
    // newer than the last one applied, so a slow old response never overwrites a newer list, and a slow server
    // (responses over 5 s) still updates the list.
    let sent = 0
    let applied = 0
    const refresh = () => {
      const seq = ++sent
      apiFetch<RoomSummary[]>('/api/rooms')
        .then((r) => {
          if (stop || seq <= applied) return
          applied = seq
          setRooms(r)
        })
        .catch(() => {}) // keep the last list on a failed refresh
    }
    const t = setInterval(refresh, REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      stop = true
      clearInterval(t)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  if (rooms.length === 0) {
    return <p className="p-4 text-[15px] text-muted">No conversations yet. Join or create a team to get a team chat.</p>
  }

  return (
    <ul className="flex flex-col">
      {rooms.map((r) => {
        const active = r.id === activeId
        // The open room is being read right now, so its badge is hidden even before the server catches up.
        const unread = active ? 0 : r.unreadCount
        return (
          <li key={r.id}>
            <Link
              href={`/chat/${r.id}`}
              data-testid="room-item"
              data-room-id={r.id}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-3 border-b border-line px-5 py-3.5 text-[15px] transition-colors duration-150 ${
                active ? 'bg-card' : 'hover:bg-card'
              }`}
            >
              {/* The open room: a 2px accent bar on its left edge. */}
              {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[2px] bg-accent" />}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{r.title}</span>
                <span className="text-[13px] text-muted">
                  {r.kind === 'team' ? 'Team chat' : 'Direct'}
                  {r.readOnly && ' · read-only'}
                </span>
              </span>
              {unread > 0 && (
                <span data-testid="room-unread" className="badge">
                  {unread}
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
