import 'server-only'
import { z } from 'zod'
import type postgres from 'postgres'
import type { Team, TeamData, TeamMember, TeamSummary, TeamUpdateData } from '@/shared/api/teams'
import { createTeamRoom } from './chat'
import { isUniqueViolation, sql, transaction, type Tx } from './db'
import { ApiError } from './http'
import { getPendingWithTeam } from './joinRequests'
import { cancelPendingAtHackathon, loadTeam, lockEligible, requireRoles } from './teamRules'

const isUuid = (id: string) => z.uuid().safeParse(id).success

function selectTeamSummaries(filter: postgres.PendingQuery<postgres.Row[]>) {
  // Open slots come back as one JSON array per team (keys already camelCase, matching OpenRole).
  return sql<(TeamSummary & { description: string })[]>`
    select t.id, t.hackathon_id, h.name as hackathon_name, t.name, t.owner_id, t.description,
      (select count(*)::int from team_members m where m.team_id = t.id) as member_count,
      h.max_team_size::int as max_team_size,
      coalesce((
        select json_agg(json_build_object('id', o.id, 'roleId', o.role_id, 'roleName', r.name) order by o.role_id, o.id)
        from team_open_roles o join roles r on r.id = o.role_id
        where o.team_id = t.id
      ), '[]'::json) as open_roles
    from teams t join hackathons h on h.id = t.hackathon_id
    where t.deleted_at is null and ${filter}
    order by t.created_at, t.id`
}

/** Live teams at a hackathon, oldest first ([] for an unknown id; the route checks the hackathon exists). */
export async function listTeamsForHackathon(hackathonId: string): Promise<TeamSummary[]> {
  if (!isUuid(hackathonId)) return []
  const rows = await selectTeamSummaries(sql`t.hackathon_id = ${hackathonId}`)
  return rows.map(({ description: _description, ...summary }) => summary)
}

/** One team with members and the viewer's relation to it, or null (unknown, malformed or deleted id). */
export async function getTeam(id: string, viewerId: string): Promise<Team | null> {
  if (!isUuid(id)) return null
  const [summary] = await selectTeamSummaries(sql`t.id = ${id}`)
  if (!summary) return null
  const [members, pending] = await Promise.all([
    sql<TeamMember[]>`
      select m.profile_id, p.display_name, m.role_id::int as role_id, r.name as role_name,
        (m.profile_id = t.owner_id) as is_owner
      from team_members m
      join teams t on t.id = m.team_id
      join profiles p on p.id = m.profile_id
      join roles r on r.id = m.role_id
      where m.team_id = ${id}
      order by is_owner desc, m.joined_at, p.display_name`,
    getPendingWithTeam(id, viewerId),
  ])
  const isOwner = summary.ownerId === viewerId
  const isMember = members.some((m) => m.profileId === viewerId)
  return { ...summary, members, viewer: { isOwner, isMember, pending } }
}

async function getTeamOrThrow(id: string, viewerId: string): Promise<Team> {
  const team = await getTeam(id, viewerId)
  if (!team) throw new ApiError('not_found', 'Team not found')
  return team
}

async function insertOpenRoles(tx: Tx, teamId: string, roleIds: number[]): Promise<void> {
  if (roleIds.length === 0) return
  await tx`insert into team_open_roles (team_id, role_id) select ${teamId}, unnest(${roleIds}::int[])::smallint`
}

/** POST /api/teams: the owner becomes the first member. */
export async function createTeam(userId: string, input: TeamData): Promise<Team> {
  let id: string
  try {
    id = await transaction(async (tx) => {
      const [hackathon] = await tx<{ maxTeamSize: number }[]>`
        select max_team_size::int as max_team_size from hackathons where id = ${input.hackathonId}`
      if (!hackathon) throw new ApiError('not_found', 'Hackathon not found')
      await requireRoles(tx, [input.ownerRoleId, ...input.openRoleIds])
      if (1 + input.openRoleIds.length > hackathon.maxTeamSize) {
        throw new ApiError('invalid', `openRoleIds: A team here has at most ${hackathon.maxTeamSize} people, you included`)
      }
      await lockEligible(tx, userId, input.hackathonId, 'self')
      const [team] = await tx<{ id: string }[]>`
        insert into teams (hackathon_id, owner_id, name, description)
        values (${input.hackathonId}, ${userId}, ${input.name}, ${input.description})
        returning id`
      await tx`
        insert into team_members (team_id, profile_id, role_id, hackathon_id)
        values (${team.id}, ${userId}, ${input.ownerRoleId}, ${input.hackathonId})`
      await insertOpenRoles(tx, team.id, input.openRoleIds)
      await createTeamRoom(tx, team.id)
      // Starting a team is joining one: the owner's other pending items at this hackathon end.
      await cancelPendingAtHackathon(tx, userId, input.hackathonId)
      return team.id
    })
  } catch (error) {
    if (isUniqueViolation(error, 'team_members_profile_id_hackathon_id_key')) {
      throw new ApiError('on_team_for_hackathon', 'You are already on a team for this hackathon')
    }
    throw error
  }
  return getTeamOrThrow(id, userId)
}

/** PATCH /api/teams/:id (owner). openRoleIds replaces every open slot. */
export async function updateTeam(teamId: string, userId: string, input: TeamUpdateData): Promise<Team> {
  await transaction(async (tx) => {
    // Locking the team makes this wait for (or block) a concurrent accept on the same team.
    const team = await loadTeam(tx, teamId, true)
    if (team.ownerId !== userId) throw new ApiError('forbidden', 'Only the team owner can edit the team')
    if (input.name !== undefined || input.description !== undefined) {
      await tx`
        update teams set
          name = coalesce(${input.name ?? null}, name),
          description = coalesce(${input.description ?? null}, description)
        where id = ${teamId}`
    }
    if (input.openRoleIds) {
      await requireRoles(tx, input.openRoleIds)
      const [{ members }] = await tx<{ members: number }[]>`
        select count(*)::int as members from team_members where team_id = ${teamId}`
      if (members + input.openRoleIds.length > team.maxTeamSize) {
        throw new ApiError('invalid', `openRoleIds: Members plus open roles can't exceed ${team.maxTeamSize}`)
      }
      await tx`delete from team_open_roles where team_id = ${teamId}`
      await insertOpenRoles(tx, teamId, input.openRoleIds)
    }
  })
  return getTeamOrThrow(teamId, userId)
}

/** DELETE /api/teams/:id (owner): soft delete, free the members, cancel pending items. */
export async function deleteTeam(teamId: string, userId: string): Promise<void> {
  await transaction(async (tx) => {
    // Lock order (see teamRules.ts): the team's pending requests before the team row.
    await tx`select id from join_requests where team_id = ${teamId} and status = 'pending' order by id for update`
    const team = await loadTeam(tx, teamId, true)
    if (team.ownerId !== userId) throw new ApiError('forbidden', 'Only the team owner can delete the team')
    await tx`update join_requests set status = 'cancelled', decided_at = now()
      where team_id = ${teamId} and status = 'pending'`
    await tx`delete from team_members where team_id = ${teamId}`
    await tx`delete from team_open_roles where team_id = ${teamId}`
    await tx`update teams set deleted_at = now() where id = ${teamId}`
  })
}

/** POST /api/teams/:id/leave (member, not owner): their role's slot reopens. */
export async function leaveTeam(teamId: string, userId: string): Promise<void> {
  await transaction(async (tx) => {
    const team = await loadTeam(tx, teamId, true)
    if (team.ownerId === userId) {
      throw new ApiError('forbidden', "The owner can't leave; delete the team instead")
    }
    const [left] = await tx<{ roleId: number }[]>`
      delete from team_members where team_id = ${teamId} and profile_id = ${userId} returning role_id::int as role_id`
    if (!left) throw new ApiError('forbidden', 'You are not on this team')
    await tx`insert into team_open_roles (team_id, role_id) values (${teamId}, ${left.roleId})`
  })
}
