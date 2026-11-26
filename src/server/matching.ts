import 'server-only'
import { z } from 'zod'
import type { Suggestion } from '@/shared/api/matching'
import { sql } from './db'
import { ApiError } from './http'

/**
 * Ranked teammate suggestions for a team's open roles (owner only). One query:
 * open roles → candidates (attending, on no team there, not the owner) → their skills per open role → rank.
 */
export async function suggestTeammates(teamId: string, viewerId: string): Promise<Suggestion[]> {
  if (!z.uuid().safeParse(teamId).success) throw new ApiError('not_found', 'Team not found')
  const [team] = await sql<{ ownerId: string; hackathonId: string }[]>`
    select owner_id, hackathon_id from teams where id = ${teamId} and deleted_at is null`
  if (!team) throw new ApiError('not_found', 'Team not found')
  if (team.ownerId !== viewerId) throw new ApiError('forbidden', 'Only the team owner sees suggestions')

  return sql<Suggestion[]>`
    with open_roles as (
      select distinct role_id from team_open_roles where team_id = ${teamId}
    ),
    candidates as (
      select a.profile_id from attendance a
      where a.hackathon_id = ${team.hackathonId} and a.profile_id <> ${team.ownerId}
        and not exists (
          select 1 from team_members m where m.profile_id = a.profile_id and m.hackathon_id = ${team.hackathonId})
    ),
    -- One row per (candidate, open role they cover), with their skills in that role.
    hits as (
      select ps.profile_id, s.role_id, r.name as role_name, array_agg(s.name order by s.name) as skills
      from profile_skills ps
      join skills s on s.id = ps.skill_id
      join roles r on r.id = s.role_id
      where ps.profile_id in (select profile_id from candidates)
        and s.role_id in (select role_id from open_roles)
      group by ps.profile_id, s.role_id, r.name
    )
    select p.id as profile_id, p.display_name, p.school,
      json_agg(json_build_object('roleId', h.role_id, 'roleName', h.role_name, 'skills', h.skills)
        order by h.role_id) as covered_roles,
      sum(cardinality(h.skills))::int as matching_skill_count,
      (select count(*)::int from profile_skills t where t.profile_id = p.id) as total_skill_count,
      (select jr.direction from join_requests jr
        where jr.team_id = ${teamId} and jr.candidate_id = p.id and jr.status = 'pending') as pending
    from hits h join profiles p on p.id = h.profile_id
    group by p.id
    order by count(*) desc, matching_skill_count desc, total_skill_count desc, p.display_name, p.id`
}
