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

export const metadata: Metadata = { title: 'Team · Team Finder' }

export default function TeamPage({ params }: PageProps<'/teams/[id]'>) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading team…</p>}>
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
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href={`/hackathons/${team.hackathonId}`} className="text-sm text-zinc-500 hover:underline">
          ← {team.hackathonName}
        </Link>
        <h1 className="text-2xl font-semibold" data-testid="team-title">
          {team.name}
        </h1>
        <p className="text-sm text-zinc-500">
          {team.memberCount}/{team.maxTeamSize} members
        </p>
        {team.description && <p className="whitespace-pre-line">{team.description}</p>}
      </header>

      <TeamActions team={team} teamRoomId={teamRoomId} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Members</h2>
        <ul className="flex flex-col gap-2">
          {team.members.map((m) => (
            <li
              key={m.profileId}
              data-testid="team-member"
              className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
            >
              <Link href={`/u/${m.profileId}`} className="hover:underline">
                {m.displayName}
                {m.isOwner && <span className="text-zinc-500"> · owner</span>}
              </Link>
              <span className="chip">{m.roleName}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Still needed</h2>
        {team.openRoles.length === 0 ? (
          <p className="text-sm text-zinc-500">No open roles.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {team.openRoles.map((r) => (
              <span key={r.id} data-testid="open-role" className="chip">
                {r.roleName}
              </span>
            ))}
          </div>
        )}
      </section>

      {team.viewer.isOwner && <OwnerPanel team={team} viewerId={user.id} />}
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
      <section className="flex flex-col gap-3" data-testid="suggestions">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Suggested teammates</h2>
          <p className="text-sm text-zinc-500">
            Attendees on no team yet, ranked by how many of your open roles they cover, then by matching skills.
          </p>
        </div>
        <SuggestionList teamId={team.id} suggestions={suggestions} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Requests to join</h2>
        {incoming.length === 0 ? (
          <p className="text-sm text-zinc-500">No pending requests.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {incoming.map((r) => (
              <RequestRow key={r.id} item={r} side="incoming" testId="team-request" />
            ))}
          </ul>
        )}
        {invites.length > 0 && (
          <>
            <h3 className="font-medium">Invites sent</h3>
            <ul className="flex flex-col gap-2">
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
