import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getTeam } from '@/server/teams'
import { getInbox } from '@/server/joinRequests'
import { suggestTeammates } from '@/server/matching'
import { listRooms } from '@/server/chat'
import type { Team } from '@/shared/api/teams'
import { RequestRow } from '@/components/RequestRow'
import { SuggestionList } from '@/components/SuggestionList'
import { TeamActions } from '@/components/TeamActions'
import { PageHead } from '@/components/PageHead'

export const metadata: Metadata = { title: 'Team · Team Finder' }

export default function TeamPage({ params }: PageProps<'/teams/[id]'>) {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <Suspense fallback={<p className="muted">Loading team…</p>}>
        <TeamView params={params} />
      </Suspense>
    </div>
  )
}

async function TeamView({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([getCurrentUser(), params])
  if (!user) redirect('/signin')
  const [team, rooms] = await Promise.all([getTeam(id, user.id), listRooms(user.id)]) // team: null for unknown/deleted
  if (!team) notFound()
  const teamRoomId = rooms.find((r) => r.kind === 'team' && r.teamId === team.id)?.id ?? null

  return (
    <article className="flex flex-col gap-10">
      <PageHead
        eyebrow={
          <Link href={`/hackathons/${team.hackathonId}`} className="link">
            ← {team.hackathonName}
          </Link>
        }
        title={team.name}
        testId="team-title"
        lead={
          <>
            <span className="font-mono text-[15px]">
              {team.memberCount}/{team.maxTeamSize}
            </span>{' '}
            members
          </>
        }
      />
      {team.description && <p className="m-0 max-w-[62ch] whitespace-pre-line text-[18px]">{team.description}</p>}

      <TeamActions team={team} teamRoomId={teamRoomId} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-5">
          <section className="card flex flex-col gap-4" aria-labelledby="members-h">
            <h2 id="members-h" className="section-title">
              Members
            </h2>
            <ul className="m-0 flex list-none flex-col p-0">
              {team.members.map((m) => (
                <li
                  key={m.profileId}
                  data-testid="team-member"
                  className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-0 first:pt-0"
                >
                  <Link href={`/u/${m.profileId}`} className="link">
                    {m.displayName}
                    {m.isOwner && <span className="muted"> · owner</span>}
                  </Link>
                  <span className="chip">{m.roleName}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card flex flex-col gap-4" aria-labelledby="needed-h">
            <h2 id="needed-h" className="section-title">
              Still needed
            </h2>
            {team.openRoles.length === 0 ? (
              <p className="muted m-0">No open roles.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {team.openRoles.map((r) => (
                  <span key={r.id} data-testid="open-role" className="chip chip-selected">
                    {r.roleName}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        {team.viewer.isOwner && (
          <div className="flex flex-col gap-6 lg:col-span-7">
            <OwnerPanel team={team} viewerId={user.id} />
          </div>
        )}
      </div>
    </article>
  )
}

/** Owner only: pending requests to decide, invites the team has sent, and suggested teammates. */
async function OwnerPanel({ team, viewerId }: { team: Team; viewerId: string }) {
  const [inbox, suggestions] = await Promise.all([getInbox(viewerId), suggestTeammates(team.id, viewerId)])
  const incoming = inbox.incoming.filter((r) => r.teamId === team.id)
  const invites = inbox.outgoing.filter((r) => r.teamId === team.id && r.direction === 'invite' && r.status === 'pending')

  return (
    <>
      <section className="card flex flex-col gap-4" data-testid="suggestions">
        <div className="flex flex-col gap-1">
          <h2 className="section-title">Suggested teammates</h2>
          <p className="muted m-0">
            Attendees on no team yet, ranked by how many of your open roles they cover, then by matching skills.
          </p>
        </div>
        <SuggestionList teamId={team.id} suggestions={suggestions} />
      </section>
      <section className="card flex flex-col gap-4">
        <h2 className="section-title">Requests to join</h2>
        {incoming.length === 0 ? (
          <p className="muted m-0">No pending requests.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {incoming.map((r) => (
              <RequestRow key={r.id} item={r} side="incoming" testId="team-request" />
            ))}
          </ul>
        )}
        {invites.length > 0 && (
          <>
            <h3 className="m-0 mt-2 text-[16px] tracking-normal">Invites sent</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {invites.map((r) => (
                <RequestRow key={r.id} item={r} side="outgoing" testId="team-invite" />
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}
