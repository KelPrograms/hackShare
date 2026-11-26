import 'server-only'
import type postgres from 'postgres'
import type { Direction, Inbox, JoinRequest, JoinStatus } from '@/shared/api/teams'
import { isUniqueViolation, sql, transaction, type Tx } from './db'
import { ApiError } from './http'
import { cancelPendingAtHackathon, loadTeam, lockEligible, requireOpenSlot } from './teamRules'

type Fragment = postgres.PendingQuery<postgres.Row[]>

function selectJoinRequests(filter: Fragment, order: Fragment) {
  // to_char gives an ISO 8601 string (postgres.js would otherwise return a Date object).
  return sql<JoinRequest[]>`
    select jr.id, jr.team_id, t.name as team_name, t.hackathon_id, jr.candidate_id, p.display_name as candidate_name,
      jr.role_id::int as role_id, r.name as role_name, jr.direction, jr.status,
      to_char(jr.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at
    from join_requests jr
    join teams t on t.id = jr.team_id
    join profiles p on p.id = jr.candidate_id
    join roles r on r.id = jr.role_id
    where ${filter}
    ${order}`
}

async function getJoinRequest(id: string): Promise<JoinRequest> {
  const [row] = await selectJoinRequests(sql`jr.id = ${id}`, sql``)
  if (!row) throw new ApiError('not_found', 'Request not found')
  return row
}

/** The candidate's pending request or invite with this team, if any (Team.viewer.pending). */
export async function getPendingWithTeam(teamId: string, candidateId: string): Promise<JoinRequest | null> {
  const [row] = await selectJoinRequests(
    sql`jr.team_id = ${teamId} and jr.candidate_id = ${candidateId} and jr.status = 'pending'`,
    sql``,
  )
  return row ?? null
}

/** incoming: pending items waiting on the viewer's decision. outgoing: items the viewer started, any status. */
export async function getInbox(viewerId: string): Promise<Inbox> {
  const [incoming, outgoing] = await Promise.all([
    selectJoinRequests(
      sql`jr.status = 'pending' and ((jr.direction = 'request' and t.owner_id = ${viewerId})
        or (jr.direction = 'invite' and jr.candidate_id = ${viewerId}))`,
      sql`order by jr.created_at desc, jr.id`,
    ),
    selectJoinRequests(
      sql`(jr.direction = 'request' and jr.candidate_id = ${viewerId})
        or (jr.direction = 'invite' and t.owner_id = ${viewerId})`,
      sql`order by (jr.status = 'pending') desc, jr.created_at desc, jr.id limit 50`,
    ),
  ])
  return { incoming, outgoing }
}

/** Inserts a pending request or invite after all checks; a racing duplicate maps to duplicate_pending. */
async function createJoinRequest(
  teamId: string,
  candidateId: string,
  roleId: number,
  direction: Direction,
  actorId: string,
): Promise<JoinRequest> {
  let id: string
  try {
    id = await transaction(async (tx) => {
      const team = await loadTeam(tx, teamId, false)
      if (direction === 'invite' && team.ownerId !== actorId) {
        throw new ApiError('forbidden', 'Only the team owner can invite')
      }
      await lockEligible(tx, candidateId, team.hackathonId, direction === 'request' ? 'self' : 'candidate', teamId)
      const [existing] = await tx`
        select 1 from join_requests where team_id = ${teamId} and candidate_id = ${candidateId} and status = 'pending'`
      if (existing) throw new ApiError('duplicate_pending', 'There is already a pending request or invite')
      await requireOpenSlot(tx, team, roleId)
      const [row] = await tx<{ id: string }[]>`
        insert into join_requests (team_id, candidate_id, role_id, direction)
        values (${teamId}, ${candidateId}, ${roleId}, ${direction})
        returning id`
      return row.id
    })
  } catch (error) {
    if (isUniqueViolation(error, 'join_requests_one_pending_idx')) {
      throw new ApiError('duplicate_pending', 'There is already a pending request or invite')
    }
    throw error
  }
  return getJoinRequest(id)
}

/** POST /api/teams/:id/requests: the signed-in user asks to join as roleId. */
export function requestToJoin(teamId: string, userId: string, roleId: number): Promise<JoinRequest> {
  return createJoinRequest(teamId, userId, roleId, 'request', userId)
}

/** POST /api/teams/:id/invites: the team owner invites candidateId as roleId. */
export function inviteToTeam(teamId: string, ownerId: string, candidateId: string, roleId: number): Promise<JoinRequest> {
  return createJoinRequest(teamId, candidateId, roleId, 'invite', ownerId)
}

type LockedRequest = {
  id: string
  teamId: string
  candidateId: string
  roleId: number
  direction: Direction
  status: JoinStatus
  ownerId: string
  hackathonId: string
}

type Action = 'accept' | 'decline' | 'cancel'

/** Who may act: accept/decline belong to the side that didn't start it; cancel to the side that did. */
function mayAct(req: LockedRequest, actorId: string, action: Action): boolean {
  const starter = req.direction === 'request' ? req.candidateId : req.ownerId
  const receiver = req.direction === 'request' ? req.ownerId : req.candidateId
  return actorId === (action === 'cancel' ? starter : receiver)
}

async function lockRequest(tx: Tx, id: string, actorId: string, action: Action): Promise<LockedRequest> {
  const [req] = await tx<LockedRequest[]>`
    select jr.id, jr.team_id, jr.candidate_id, jr.role_id::int as role_id, jr.direction, jr.status,
      t.owner_id, t.hackathon_id
    from join_requests jr join teams t on t.id = jr.team_id
    where jr.id = ${id}
    for update of jr`
  if (!req) throw new ApiError('not_found', 'Request not found')
  if (req.status !== 'pending') throw new ApiError('not_pending', `This is already ${req.status}`)
  if (!mayAct(req, actorId, action)) throw new ApiError('forbidden', `You can't ${action} this`)
  return req
}

/** POST /api/join-requests/:id/accept. One transaction, in the order the plan fixes (see comments). */
export async function acceptJoinRequest(id: string, actorId: string): Promise<JoinRequest> {
  try {
    await transaction(async (tx) => {
      // Lock the candidate's attendance row first: two teams accepting the same person at once then queue
      // here instead of deadlocking, and the second one finds its request already cancelled (not_pending).
      const [who] = await tx<{ candidateId: string; hackathonId: string }[]>`
        select jr.candidate_id, t.hackathon_id from join_requests jr join teams t on t.id = jr.team_id
        where jr.id = ${id}`
      if (!who) throw new ApiError('not_found', 'Request not found')
      await tx`select 1 from attendance
        where profile_id = ${who.candidateId} and hackathon_id = ${who.hackathonId} for update`

      // 1-2. Lock the request; it must be pending; the right side must be accepting.
      const req = await lockRequest(tx, id, actorId, 'accept')
      // 3-4. Lock the team so concurrent accepts count members one at a time.
      const team = await loadTeam(tx, req.teamId, true)
      const [{ members }] = await tx<{ members: number }[]>`
        select count(*)::int as members from team_members where team_id = ${team.id}`
      if (members >= team.maxTeamSize) throw new ApiError('team_full', 'Team is full')
      // 5. Use up one open slot for the role.
      const [slot] = await tx`
        delete from team_open_roles
        where id = (select id from team_open_roles where team_id = ${team.id} and role_id = ${req.roleId} limit 1)
        returning id`
      if (!slot) throw new ApiError('role_filled', 'That role is no longer open')
      // 6. Add the member; the unique (profile_id, hackathon_id) index is the last line of defence.
      await tx`
        insert into team_members (team_id, profile_id, role_id, hackathon_id)
        values (${team.id}, ${req.candidateId}, ${req.roleId}, ${team.hackathonId})`
      // 7-8. Mark accepted; cancel the candidate's other pending items at this hackathon.
      await tx`update join_requests set status = 'accepted', decided_at = now() where id = ${id}`
      await cancelPendingAtHackathon(tx, req.candidateId, team.hackathonId, id)
    })
  } catch (error) {
    if (isUniqueViolation(error, 'team_members_profile_id_hackathon_id_key')) {
      throw new ApiError('already_on_team', 'Already on a team for this hackathon')
    }
    throw error
  }
  return getJoinRequest(id)
}

/** POST /api/join-requests/:id/decline | cancel. */
export async function closeJoinRequest(id: string, actorId: string, action: 'decline' | 'cancel'): Promise<JoinRequest> {
  const status: JoinStatus = action === 'decline' ? 'declined' : 'cancelled'
  await transaction(async (tx) => {
    await lockRequest(tx, id, actorId, action)
    await tx`update join_requests set status = ${status}, decided_at = now() where id = ${id}`
  })
  return getJoinRequest(id)
}
