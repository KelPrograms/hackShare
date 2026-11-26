import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getInbox } from '@/server/joinRequests'
import { RequestRow } from '@/components/RequestRow'

export const metadata: Metadata = { title: 'Inbox · Team Finder' }

export default function InboxPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <h1 className="text-2xl font-semibold">Inbox</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading your inbox…</p>}>
        <InboxView />
      </Suspense>
    </div>
  )
}

async function InboxView() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const { incoming, outgoing } = await getInbox(user.id)

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" data-testid="inbox-incoming">
        <h2 className="text-lg font-semibold">Waiting on you ({incoming.length})</h2>
        {incoming.length === 0 ? (
          <p className="text-sm text-zinc-500">Nothing to decide right now.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {incoming.map((r) => (
              <RequestRow key={r.id} item={r} side="incoming" />
            ))}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-3" data-testid="inbox-outgoing">
        <h2 className="text-lg font-semibold">Sent by you</h2>
        {outgoing.length === 0 ? (
          <p className="text-sm text-zinc-500">You haven’t sent any requests or invites.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {outgoing.map((r) => (
              <RequestRow key={r.id} item={r} side="outgoing" />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
