import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getInbox } from '@/server/joinRequests'
import { PageHead } from '@/components/PageHead'
import { RequestRow } from '@/components/RequestRow'

export const metadata: Metadata = { title: 'Inbox · Team Finder' }

export default function InboxPage() {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <PageHead title="Inbox" lead="Requests and invites waiting on you, and the ones you sent." />
      <Suspense fallback={<p className="muted">Loading your inbox…</p>}>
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
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card flex flex-col gap-4" data-testid="inbox-incoming">
        <h2 className="section-title">
          Waiting on you <span className="muted font-mono text-[16px]">{incoming.length}</span>
        </h2>
        {incoming.length === 0 ? (
          <p className="muted m-0">Nothing to decide right now.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {incoming.map((r) => (
              <RequestRow key={r.id} item={r} side="incoming" />
            ))}
          </ul>
        )}
      </section>
      <section className="card flex flex-col gap-4" data-testid="inbox-outgoing">
        <h2 className="section-title">Sent by you</h2>
        {outgoing.length === 0 ? (
          <p className="muted m-0">You haven’t sent any requests or invites.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {outgoing.map((r) => (
              <RequestRow key={r.id} item={r} side="outgoing" />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
