import type { Metadata } from 'next'
import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getRoom, listMessages, listRooms } from '@/server/chat'
import { getMe } from '@/server/profiles'
import { CHAT_LIMITS } from '@/shared/api/chat'
import { ChatRoom } from '@/components/chat/ChatRoom'
import { RoomList } from '@/components/chat/RoomList'

export const metadata: Metadata = { title: 'Chat · Team Finder' }

export default function RoomPage({ params }: PageProps<'/chat/[roomId]'>) {
  return (
    <Suspense fallback={<p className="p-10 text-muted">Loading conversation…</p>}>
      <RoomView params={params} />
    </Suspense>
  )
}

async function RoomView({ params }: { params: Promise<{ roomId: string }> }) {
  const [user, { roomId }] = await Promise.all([getCurrentUser(), params])
  if (!user) redirect('/signin')
  // getRoom is null both for unknown rooms and for rooms the viewer isn't in, so outsiders see a 404.
  const room = await getRoom(roomId, user.id)
  if (!room) notFound()
  const [rooms, latest, { profile }] = await Promise.all([
    listRooms(user.id),
    listMessages(roomId, user.id, { limit: CHAT_LIMITS.pageSize }), // newest first
    getMe(user),
  ])
  const me = { id: user.id, name: profile?.displayName ?? user.email }

  return (
    // The chat fills the screen under the nav: one app window on the page's edges.
    <div className="wrap flex py-6">
      <div className="app-frame grid h-[calc(100dvh-var(--nav)-48px)] min-h-[480px] w-full grid-cols-1 md:grid-cols-[20rem_1fr]">
      <aside className="hidden overflow-y-auto border-r border-line bg-bg md:block">
        <RoomList initialRooms={rooms} activeId={room.id} />
      </aside>
      {/* key: a fresh hook state (and Realtime channel) per room when navigating between rooms. */}
      <ChatRoom key={room.id} room={room} me={me} initialMessages={latest} />
      </div>
    </div>
  )
}
