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
    <Suspense fallback={<p className="p-10 text-zinc-500">Loading conversation…</p>}>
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
    <div className="mx-auto grid h-[calc(100dvh-3.5rem)] w-full max-w-5xl grid-cols-1 border-x border-zinc-200 md:grid-cols-[18rem_1fr] dark:border-zinc-800">
      <aside className="hidden overflow-y-auto border-r border-zinc-200 md:block dark:border-zinc-800">
        <RoomList initialRooms={rooms} activeId={room.id} />
      </aside>
      {/* key: a fresh hook state (and Realtime channel) per room when navigating between rooms. */}
      <ChatRoom key={room.id} room={room} me={me} initialMessages={latest} />
    </div>
  )
}
