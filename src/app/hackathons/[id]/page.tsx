import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getHackathon } from '@/server/hackathons'
import { listTeamsForHackathon } from '@/server/teams'
import { AttendButton } from '@/components/AttendButton'
import { PageHead } from '@/components/PageHead'
import { TeamCard } from '@/components/TeamCard'
import { formatDateRange } from '@/components/dates'

export const metadata: Metadata = { title: 'Hackathon · Team Finder' }

export default function HackathonPage({ params }: PageProps<'/hackathons/[id]'>) {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <Suspense fallback={<p className="muted">Loading hackathon…</p>}>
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
    <article className="flex flex-col gap-12">
      <PageHead
        eyebrow={
          <Link href="/hackathons" className="link">
            ← All hackathons
          </Link>
        }
        title={h.name}
        lead={
          <>
            <span className="font-mono text-[15px]">{formatDateRange(h.startsOn, h.endsOn)}</span> · {h.location} · teams
            up to {h.maxTeamSize}
            {h.url && (
              <>
                {' · '}
                <a href={h.url} target="_blank" rel="noopener noreferrer" className="link text-ink">
                  Event website
                </a>
              </>
            )}
          </>
        }
      />
      <div className="card card--tight flex flex-wrap items-center justify-between gap-4">
        <AttendButton hackathonId={h.id} attending={h.attending} attendeeCount={h.attendeeCount} />
        {h.attending ? (
          <Link href={`/teams/new?hackathon=${h.id}`} className="btn-primary" data-testid="team-new">
            Create team
          </Link>
        ) : (
          <span className="muted">Attend to create or join a team</span>
        )}
      </div>

      <section className="flex flex-col gap-5" aria-labelledby="teams-h">
        <h2 id="teams-h" className="section-title">
          Teams <span className="muted font-mono text-[16px]">{teams.length}</span>
        </h2>
        {teams.length === 0 ? (
          <p className="muted m-0">No teams yet. Create the first one.</p>
        ) : (
          <ul className="m-0 grid list-none gap-6 p-0 md:grid-cols-2 xl:grid-cols-3">
            {teams.map((t) => (
              <TeamCard key={t.id} team={t} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-5" aria-labelledby="attendees-h">
        <h2 id="attendees-h" className="section-title">
          Attendees <span className="muted font-mono text-[16px]">{h.attendees.length}</span>
        </h2>
        {h.attendees.length === 0 ? (
          <p className="muted m-0">Nobody has marked this one yet. Be the first.</p>
        ) : (
          <ul className="m-0 grid list-none gap-x-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {h.attendees.map((a) => (
              <li key={a.id} data-testid="attendee" className="flex items-center justify-between gap-3 border-b border-line py-3">
                <Link href={`/u/${a.id}`} className="link">
                  {a.displayName}
                  {a.id === user.id && <span className="muted"> (you)</span>}
                </Link>
                <span className={`text-[13px] font-medium ${a.onTeam ? 'text-muted' : 'text-emerald-700'}`}>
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
