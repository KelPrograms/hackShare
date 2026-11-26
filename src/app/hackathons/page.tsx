import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listHackathons } from '@/server/hackathons'
import { AttendButton } from '@/components/AttendButton'
import { formatDateRange } from '@/components/dates'

export const metadata: Metadata = { title: 'Hackathons · Team Finder' }

export default function HackathonsPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Hackathons</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Mark the ones you’re going to, so teams there can find you.
        </p>
      </div>
      {/* Reads the session (attending flags are per viewer), so it streams in behind <Suspense>. */}
      <Suspense fallback={<p className="text-zinc-500">Loading hackathons…</p>}>
        <HackathonList />
      </Suspense>
    </div>
  )
}

async function HackathonList() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const hackathons = await listHackathons(user.id)

  if (hackathons.length === 0) return <p className="text-zinc-500">No upcoming hackathons.</p>
  return (
    <ul className="flex flex-col gap-3">
      {hackathons.map((h) => (
        <li
          key={h.id}
          data-testid="hackathon-card"
          className="flex flex-wrap items-center gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Link href={`/hackathons/${h.id}`} className="text-lg font-semibold hover:underline">
              {h.name}
            </Link>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {formatDateRange(h.startsOn, h.endsOn)} · {h.location} · teams up to {h.maxTeamSize}
            </p>
          </div>
          <AttendButton hackathonId={h.id} attending={h.attending} attendeeCount={h.attendeeCount} />
        </li>
      ))}
    </ul>
  )
}
