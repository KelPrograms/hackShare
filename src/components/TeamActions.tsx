'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Team } from '@/shared/api/teams'
import { RequestRow } from './RequestRow'
import { RoleSelect } from './RoleSelect'
import { useApiAction } from './useApiAction'

/** What the viewer can do on a team page: request to join, answer an invite, leave, or (owner) delete. */
export function TeamActions({ team, teamRoomId }: { team: Team; teamRoomId: string | null }) {
  const chatHref = teamRoomId ? `/chat/${teamRoomId}` : '/chat'
  const router = useRouter()
  const { run, busy, error } = useApiAction()
  // One choice per role even if the team needs two of the same.
  const choices = [...new Map(team.openRoles.map((r) => [r.roleId, { id: r.roleId, name: r.roleName }])).values()]
  const [picked, setRoleId] = useState<number | null>(null)
  // If the picked role is no longer open (the list changed after a refresh), fall back to the first open one,
  // so a request is never sent for a role that isn't offered (or for 0).
  const roleId = choices.some((c) => c.id === picked) ? (picked as number) : (choices[0]?.id ?? 0)
  const roleName = choices.find((c) => c.id === roleId)?.name ?? ''
  const { viewer } = team
  const full = team.memberCount >= team.maxTeamSize

  const errorLine = error && (
    <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
      {error}
    </p>
  )

  if (viewer.isOwner) {
    async function onDelete() {
      if ((await run(`/api/teams/${team.id}`, { method: 'DELETE' })) !== undefined) {
        router.push(`/hackathons/${team.hackathonId}`)
      }
    }
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex gap-2">
          <Link href={chatHref} className="btn-primary" data-testid="team-chat-link">
            Team chat
          </Link>
          <button type="button" disabled={busy} onClick={onDelete} data-testid="team-delete" className="btn-secondary">
            Delete team
          </button>
        </div>
        {errorLine}
      </div>
    )
  }

  if (viewer.isMember) {
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex gap-2">
          <Link href={chatHref} className="btn-primary" data-testid="team-chat-link">
            Team chat
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(`/api/teams/${team.id}/leave`, { method: 'POST' })}
            data-testid="team-leave"
            className="btn-secondary"
          >
            Leave team
          </button>
        </div>
        {errorLine}
      </div>
    )
  }

  if (viewer.pending) {
    // My own request (I can cancel it) or an invite to me (I accept or decline).
    // Its row also carries the "Message owner" button (POST /api/teams/:id/direct-room).
    const side = viewer.pending.direction === 'request' ? 'outgoing' : 'incoming'
    return (
      <ul>
        <RequestRow item={viewer.pending} side={side} testId="viewer-pending" />
      </ul>
    )
  }

  if (full) return <p className="text-[15px] text-muted">This team is full.</p>
  if (choices.length === 0) return <p className="text-[15px] text-muted">This team isn’t looking for anyone right now.</p>

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {choices.length > 1 && (
          <RoleSelect roles={choices} value={roleId} onChange={setRoleId} label="Role to join as" testId="request-role" />
        )}
        <button
          type="button"
          disabled={busy || roleId === 0}
          onClick={() => run(`/api/teams/${team.id}/requests`, { method: 'POST', body: { roleId } })}
          data-testid="request-join"
          className="btn-primary"
        >
          Request to join as {roleName}
        </button>
      </div>
      {errorLine}
    </div>
  )
}
