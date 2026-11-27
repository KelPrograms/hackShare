import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listRooms } from '@/server/chat'
import { RoomList } from '@/components/chat/RoomList'

export const metadata: Metadata = { title: 'Chat · Team Finder' }

export default function ChatPage() {
  return (
    <Suspense fallback={<p className="p-10 text-zinc-500">Loading your conversations…</p>}>
      <ChatHome />
    </Suspense>
  )
}

async function ChatHome() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const rooms = await listRooms(user.id)
  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 border-x border-zinc-200 md:grid-cols-[18rem_1fr] dark:border-zinc-800">
      <aside className="border-b border-zinc-200 md:border-b-0 md:border-r dark:border-zinc-800">
        <RoomList initialRooms={rooms} activeId={null} />
      </aside>
      <div className="hidden items-center justify-center text-sm text-zinc-500 md:flex">Pick a conversation.</div>
    </div>
  )
}
