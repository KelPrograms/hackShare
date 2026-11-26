import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getHackathon } from '@/server/hackathons'
import { listTeamsForHackathon } from '@/server/teams'
import { AttendButton } from '@/components/AttendButton'
import { TeamCard } from '@/components/TeamCard'
import { formatDateRange } from '@/components/dates'

export const metadata: Metadata = { title: 'Hackathon · Team Finder' }

export default function HackathonPage({ params }: PageProps<'/hackathons/[id]'>) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <Link href="/hackathons" className="text-sm text-zinc-500 hover:underline">
        ← All hackathons
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Loading hackathon…</p>}>
        <HackathonView params={params} />
      </Suspense>
    </div>
  )
}

async function HackathonView({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([getCurrentUser(), params])
  if (!user) redirect('/signin')
  const [h, teams] = await Promise.all([getHackathon(id, user.id), listTeamsForHackathon(id)]) // null for an unknown or malformed id
  if (!h) notFound()

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-2xl font-semibold">{h.name}</h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            {formatDateRange(h.startsOn, h.endsOn)} · {h.location} · teams up to {h.maxTeamSize}
          </p>
          {h.url && (
            <a href={h.url} target="_blank" rel="noopener noreferrer" className="link text-sm">
              Event website
            </a>
          )}
        </div>
        <AttendButton hackathonId={h.id} attending={h.attending} attendeeCount={h.attendeeCount} />
      </header>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Teams</h2>
          {h.attending ? (
            <Link href={`/teams/new?hackathon=${h.id}`} className="btn-primary py-1.5" data-testid="team-new">
              Create team
            </Link>
          ) : (
            <span className="text-sm text-zinc-500">Attend to create or join a team</span>
          )}
        </div>
        {teams.length === 0 ? (
          <p className="text-sm text-zinc-500">No teams yet.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {teams.map((t) => (
              <TeamCard key={t.id} team={t} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Attendees</h2>
        {h.attendees.length === 0 ? (
          <p className="text-sm text-zinc-500">Nobody has marked this one yet. Be the first.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {h.attendees.map((a) => (
              <li
                key={a.id}
                data-testid="attendee"
                className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <Link href={`/u/${a.id}`} className="hover:underline">
                  {a.displayName}
                  {a.id === user.id && <span className="text-zinc-500"> (you)</span>}
                </Link>
                <span className={`text-xs ${a.onTeam ? 'text-zinc-500' : 'text-emerald-600'}`}>
                  {a.onTeam ? 'On a team' : 'Looking for a team'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}
