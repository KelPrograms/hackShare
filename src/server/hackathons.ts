import 'server-only'
import { z } from 'zod'
import type { Hackathon, HackathonDetail } from '@/shared/api/hackathons'
import { sql, transaction } from './db'
import { ApiError } from './http'
import { cancelPendingAtHackathon } from './teamRules'

const isUuid = (id: string) => z.uuid().safeParse(id).success

// One query shape for the list and for single hackathons; `onlyId` narrows it to one row.
function hackathonRows(viewerId: string, onlyId?: string) {
  return sql<Hackathon[]>`
    select
      h.id, h.name, h.starts_on::text as starts_on, h.ends_on::text as ends_on, h.location, h.url,
      h.max_team_size::int as max_team_size,
      (select count(*)::int from attendance a where a.hackathon_id = h.id) as attendee_count,
      exists (select 1 from attendance a where a.hackathon_id = h.id and a.profile_id = ${viewerId}) as attending
    from hackathons h
    ${onlyId ? sql`where h.id = ${onlyId}` : sql``}
    order by h.starts_on, h.name`
}

/** Every hackathon, soonest first, with the viewer's attendance. */
export async function listHackathons(viewerId: string): Promise<Hackathon[]> {
  return hackathonRows(viewerId)
}

async function getHackathonSummary(id: string, viewerId: string): Promise<Hackathon | null> {
  if (!isUuid(id)) return null
  const [row] = await hackathonRows(viewerId, id)
  return row ?? null
}

/** One hackathon with its attendees, or null for an unknown or malformed id. */
export async function getHackathon(id: string, viewerId: string): Promise<HackathonDetail | null> {
  const hackathon = await getHackathonSummary(id, viewerId)
  if (!hackathon) return null
  const attendees = await sql<HackathonDetail['attendees']>`
    select p.id, p.display_name,
      exists (select 1 from team_members m where m.profile_id = p.id and m.hackathon_id = a.hackathon_id) as on_team
    from attendance a join profiles p on p.id = a.profile_id
    where a.hackathon_id = ${id}
    order by p.display_name, p.id`
  return { ...hackathon, attendees }
}

/** 404 not_found for an unknown or malformed hackathon id. */
export async function requireHackathonExists(id: string): Promise<void> {
  if (!isUuid(id)) throw new ApiError('not_found', 'Hackathon not found')
  const [row] = await sql`select 1 from hackathons where id = ${id}`
  if (!row) throw new ApiError('not_found', 'Hackathon not found')
}

/** Marks the user attending. Attending twice is a no-op. Needs a saved profile. */
export async function attendHackathon(hackathonId: string, userId: string): Promise<Hackathon> {
  await requireHackathonExists(hackathonId)
  const [profile] = await sql`select 1 from profiles where id = ${userId}`
  if (!profile) throw new ApiError('profile_required', 'Save your profile before marking yourself attending')
  // "on conflict do nothing" makes a repeat POST harmless instead of a duplicate-key error.
  await sql`
    insert into attendance (profile_id, hackathon_id) values (${userId}, ${hackathonId})
    on conflict do nothing`
  return (await getHackathonSummary(hackathonId, userId)) as Hackathon
}

/** Stops attending. Leaving when not attending is a no-op. Refused while on a team there. */
export async function leaveHackathon(hackathonId: string, userId: string): Promise<Hackathon> {
  await requireHackathonExists(hackathonId)
  await transaction(async (tx) => {
    // Lock the attendance row first (same order as accept), so a concurrent accept can't slip in between.
    await tx`select 1 from attendance where profile_id = ${userId} and hackathon_id = ${hackathonId} for update`
    const [member] = await tx`
      select 1 from team_members where profile_id = ${userId} and hackathon_id = ${hackathonId}`
    if (member) {
      throw new ApiError('on_team_for_hackathon', 'Leave your team for this hackathon before you stop attending')
    }
    await cancelPendingAtHackathon(tx, userId, hackathonId)
    await tx`delete from attendance where profile_id = ${userId} and hackathon_id = ${hackathonId}`
  })
  return (await getHackathonSummary(hackathonId, userId)) as Hackathon
}
