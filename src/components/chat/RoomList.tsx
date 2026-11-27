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
    const refresh = () =>
      apiFetch<RoomSummary[]>('/api/rooms')
        .then((r) => !stop && setRooms(r))
        .catch(() => {}) // keep the last list on a failed refresh
    const t = setInterval(refresh, REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      stop = true
      clearInterval(t)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  if (rooms.length === 0) {
    return <p className="p-4 text-sm text-zinc-500">No conversations yet. Join or create a team to get a team chat.</p>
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
              className={`flex items-center gap-2 border-b border-zinc-200 px-4 py-3 text-sm dark:border-zinc-800 ${
                active ? 'bg-zinc-100 dark:bg-zinc-800' : 'hover:bg-zinc-50 dark:hover:bg-zinc-900'
              }`}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{r.title}</span>
                <span className="text-xs text-zinc-500">
                  {r.kind === 'team' ? 'Team chat' : 'Direct'}
                  {r.readOnly && ' · read-only'}
                </span>
              </span>
              {unread > 0 && (
                <span data-testid="room-unread" className="rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">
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
