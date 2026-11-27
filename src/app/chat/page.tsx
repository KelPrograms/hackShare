import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listRooms } from '@/server/chat'
import { RoomList } from '@/components/chat/RoomList'
import { PageHead } from '@/components/PageHead'

export const metadata: Metadata = { title: 'Chat · Team Finder' }

export default function ChatPage() {
  return (
    <Suspense fallback={<p className="p-10 text-muted">Loading your conversations…</p>}>
      <ChatHome />
    </Suspense>
  )
}

async function ChatHome() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const rooms = await listRooms(user.id)
  return (
    <div className="wrap flex flex-col gap-8 py-12 max-sm:py-8">
      <PageHead title="Chat" lead="Your team rooms and one-on-one conversations with team owners and candidates." />
      <div className="app-frame grid min-h-[60svh] grid-cols-1 md:grid-cols-[20rem_1fr]">
        <aside className="border-b border-line bg-bg md:border-r md:border-b-0">
          <RoomList initialRooms={rooms} activeId={null} />
        </aside>
        <div className="hidden items-center justify-center text-[15px] text-muted md:flex">Pick a conversation.</div>
      </div>
    </div>
  )
}
