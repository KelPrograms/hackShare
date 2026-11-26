import 'server-only'
import type { Tx } from './db'
import { ApiError } from './http'

// Checks shared by teams.ts and joinRequests.ts. Each runs inside a caller's transaction.
//
// Lock order, used everywhere so concurrent actions queue instead of deadlocking:
//   person's attendance row → join_requests rows → teams row.

export type LockedTeam = { id: string; hackathonId: string; ownerId: string; maxTeamSize: number }

/** Loads a live (not deleted) team, optionally locking its row; 404 not_found if missing. */
export async function loadTeam(tx: Tx, teamId: string, lock: boolean): Promise<LockedTeam> {
  const [team] = await tx<LockedTeam[]>`
    select t.id, t.hackathon_id, t.owner_id, h.max_team_size::int as max_team_size
    from teams t join hackathons h on h.id = t.hackathon_id
    where t.id = ${teamId} and t.deleted_at is null
    ${lock ? tx`for update of t` : tx``}`
  if (!team) throw new ApiError('not_found', 'Team not found')
  return team
}

/**
 * Checks that a person can join a team at this hackathon: saved profile, attending, not on a team there.
 * Locks their attendance row, so all joins for one person at one hackathon run one at a time.
 */
export async function lockEligible(
  tx: Tx,
  profileId: string,
  hackathonId: string,
  who: 'self' | 'candidate',
  teamId?: string,
): Promise<void> {
  const subject = who === 'self' ? 'You' : 'The candidate'
  const [profile] = await tx`select 1 from profiles where id = ${profileId}`
  if (!profile) {
    throw new ApiError(
      'profile_required',
      who === 'self' ? 'Save your profile first' : 'The candidate has no profile yet',
    )
  }
  const [attending] = await tx`
    select 1 from attendance where profile_id = ${profileId} and hackathon_id = ${hackathonId} for update`
  if (!attending) throw new ApiError('not_attending', `${subject} must be attending this hackathon`)
  const [member] = await tx<{ teamId: string }[]>`
    select team_id from team_members where profile_id = ${profileId} and hackathon_id = ${hackathonId}`
  const isAlready = who === 'self' ? 'You are already' : 'The candidate is already'
  if (member && member.teamId === teamId) throw new ApiError('already_on_team', `${isAlready} on this team`)
  if (member) throw new ApiError('on_team_for_hackathon', `${isAlready} on a team for this hackathon`)
}

/** 400 invalid unless every role id exists. */
export async function requireRoles(tx: Tx, roleIds: number[]): Promise<void> {
  const distinct = [...new Set(roleIds)]
  const [{ count }] = await tx<{ count: number }[]>`
    select count(*)::int as count from roles where id::bigint = any(${distinct}::bigint[])`
  if (count !== distinct.length) throw new ApiError('invalid', 'Unknown role')
}

/** 409 team_full when the team has no free place; 409 role_filled when roleId isn't one of its open slots. */
export async function requireOpenSlot(tx: Tx, team: LockedTeam, roleId: number): Promise<void> {
  const [{ members, open }] = await tx<{ members: number; open: number }[]>`
    select
      (select count(*)::int from team_members where team_id = ${team.id}) as members,
      (select count(*)::int from team_open_roles where team_id = ${team.id} and role_id = ${roleId}) as open`
  if (members >= team.maxTeamSize) throw new ApiError('team_full', 'Team is full')
  if (open === 0) throw new ApiError('role_filled', 'That role is not open on this team')
}

/** Cancels the person's pending requests and invites for every team at this hackathon (except one). */
export async function cancelPendingAtHackathon(
  tx: Tx,
  candidateId: string,
  hackathonId: string,
  exceptId?: string,
): Promise<void> {
  await tx`
    update join_requests jr set status = 'cancelled', decided_at = now()
    from teams t
    where t.id = jr.team_id and t.hackathon_id = ${hackathonId}
      and jr.candidate_id = ${candidateId} and jr.status = 'pending'
      ${exceptId ? tx`and jr.id <> ${exceptId}` : tx``}`
}
