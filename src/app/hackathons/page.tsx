import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listHackathons } from '@/server/hackathons'
import { AttendButton } from '@/components/AttendButton'
import { PageHead } from '@/components/PageHead'
import { formatDateRange } from '@/components/dates'

export const metadata: Metadata = { title: 'Hackathons · Team Finder' }

export default function HackathonsPage() {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <PageHead title="Hackathons" lead="Mark the ones you’re going to, so teams there can find you." />
      {/* Reads the session (attending flags are per viewer), so it streams in behind <Suspense>. */}
      <Suspense fallback={<p className="muted">Loading hackathons…</p>}>
        <HackathonList />
      </Suspense>
    </div>
  )
}

async function HackathonList() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const hackathons = await listHackathons(user.id)

  if (hackathons.length === 0) return <p className="muted">No upcoming hackathons.</p>
  return (
    <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2">
      {hackathons.map((h) => (
        <li key={h.id} data-testid="hackathon-card" className="card flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="mono text-muted">{formatDateRange(h.startsOn, h.endsOn)}</span>
            {/* The name is the card's link; its ::after covers the card so the whole card lifts and opens. */}
            <Link href={`/hackathons/${h.id}`} className="stretched text-[22px] font-medium tracking-[-0.02em]">
              {h.name}
            </Link>
            <p className="m-0 text-muted">
              {h.location} · teams up to {h.maxTeamSize}
            </p>
          </div>
          <div className="above mt-auto flex justify-start">
            <AttendButton hackathonId={h.id} attending={h.attending} attendeeCount={h.attendeeCount} />
          </div>
        </li>
      ))}
    </ul>
  )
}
