import 'server-only'
import type postgres from 'postgres'
import { z } from 'zod'
import type { Message, MessagesQuery, RoomDetail, RoomParticipant, RoomSummary } from '@/shared/api/chat'
import { sql, type Tx } from './db'
import { ApiError } from './http'

const isUuid = (id: string) => z.uuid().safeParse(id).success
type Fragment = postgres.PendingQuery<postgres.Row[]>

// ISO 8601 in UTC (postgres.js would otherwise hand back Date objects, and the contract says string).
const iso = (column: Fragment) => sql`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`

// Rooms the viewer is in, as RoomSummary rows. room_participant() is the same SQL function the RLS policies use,
// so the API and Realtime always agree on who is in a room.
function selectRooms(viewerId: string, filter: Fragment) {
  return sql<RoomSummary[]>`
    select r.id, r.kind, r.team_id,
      case when r.kind = 'team' then t.name
        else (case when t.owner_id = ${viewerId} then cp.display_name else op.display_name end) || ' · ' || t.name
      end as title,
      (select count(*)::int from messages m
        where m.room_id = r.id and m.sender_id <> ${viewerId}
          and (rr.last_read_at is null or m.created_at > rr.last_read_at)) as unread_count,
      ${iso(sql`lm.at`)} as last_message_at,
      (t.deleted_at is not null or (
        r.kind = 'direct'
        and (select jr.status from join_requests jr
             where jr.team_id = r.team_id and jr.candidate_id = r.candidate_id
             order by jr.created_at desc, jr.id desc limit 1) = 'declined'
        and not exists (select 1 from team_members tm where tm.team_id = r.team_id and tm.profile_id = r.candidate_id)
      )) as read_only
    from chat_rooms r
    join teams t on t.id = r.team_id
    join profiles op on op.id = t.owner_id
    left join profiles cp on cp.id = r.candidate_id
    left join room_reads rr on rr.room_id = r.id and rr.profile_id = ${viewerId}
    left join lateral (select max(m.created_at) as at from messages m where m.room_id = r.id) lm on true
    where public.room_participant(r.id, ${viewerId}) and ${filter}
    order by coalesce(lm.at, r.created_at) desc, r.id`
}

/** GET /api/rooms: every room the viewer is in, most recent activity first. */
export async function listRooms(viewerId: string): Promise<RoomSummary[]> {
  return selectRooms(viewerId, sql`true`)
}

/** One room with its participants, or null when it doesn't exist or the viewer isn't in it. */
export async function getRoom(roomId: string, viewerId: string): Promise<RoomDetail | null> {
  if (!isUuid(roomId)) return null
  const [room] = await selectRooms(viewerId, sql`r.id = ${roomId}`)
  if (!room) return null
  const participants = await sql<RoomParticipant[]>`
    select p.id, p.display_name from chat_rooms r
    join teams t on t.id = r.team_id
    join profiles p on
      (r.kind = 'team' and p.id in (select m.profile_id from team_members m where m.team_id = r.team_id))
      or (r.kind = 'direct' and p.id in (t.owner_id, r.candidate_id))
    where r.id = ${roomId}
    order by p.display_name, p.id`
  return { ...room, participants }
}

/** 404 for an unknown room, 403 forbidden for a non-participant. Returns whether the room is read-only. */
async function requireRoom(roomId: string, viewerId: string): Promise<{ readOnly: boolean }> {
  if (!isUuid(roomId)) throw new ApiError('not_found', 'Room not found')
  const [room] = await selectRooms(viewerId, sql`r.id = ${roomId}`)
  if (room) return { readOnly: room.readOnly }
  const [exists] = await sql`select 1 from chat_rooms where id = ${roomId}`
  if (!exists) throw new ApiError('not_found', 'Room not found')
  throw new ApiError('forbidden', "You're not in this room")
}

function selectMessages(filter: Fragment, order: Fragment, limit: number) {
  // bigint ids arrive from postgres.js as strings; float8 makes them JS numbers (exact up to 2^53).
  return sql<Message[]>`
    select m.id::float8 as id, m.room_id, m.sender_id, p.display_name as sender_name, m.body,
      ${iso(sql`m.created_at`)} as created_at
    from messages m join profiles p on p.id = m.sender_id
    where ${filter}
    ${order}
    limit ${limit}`
}

/** GET /api/rooms/:id/messages. `after` → oldest first (catch-up); otherwise newest first (history). */
export async function listMessages(roomId: string, viewerId: string, query: MessagesQuery): Promise<Message[]> {
  await requireRoom(roomId, viewerId)
  if (query.after !== undefined) {
    return selectMessages(sql`m.room_id = ${roomId} and m.id > ${query.after}`, sql`order by m.id asc`, query.limit)
  }
  const before = query.before === undefined ? sql`` : sql`and m.id < ${query.before}`
  return selectMessages(sql`m.room_id = ${roomId} ${before}`, sql`order by m.id desc`, query.limit)
}

/** POST /api/rooms/:id/messages. `body` is already trimmed and length-checked by messageInputSchema. */
export async function postMessage(roomId: string, viewerId: string, body: string): Promise<Message> {
  const { readOnly } = await requireRoom(roomId, viewerId)
  if (readOnly) throw new ApiError('read_only', 'This conversation is read-only')
  const [row] = await sql<{ id: number }[]>`
    insert into messages (room_id, sender_id, body) values (${roomId}, ${viewerId}, ${body})
    returning id::float8 as id`
  const [message] = await selectMessages(sql`m.id = ${row.id}`, sql``, 1)
  return message
}

/** POST /api/rooms/:id/read: everything up to now counts as read. */
export async function markRoomRead(roomId: string, viewerId: string): Promise<void> {
  await requireRoom(roomId, viewerId)
  await sql`
    insert into room_reads (room_id, profile_id, last_read_at) values (${roomId}, ${viewerId}, now())
    on conflict (room_id, profile_id) do update set last_read_at = excluded.last_read_at`
}

/**
 * POST /api/teams/:id/direct-room: get or create the owner–candidate room. The owner names the candidate;
 * the candidate names nobody. Needs a request or invite between them (any status).
 */
export async function openDirectRoom(
  teamId: string,
  viewerId: string,
  candidateId: string | undefined,
): Promise<{ roomId: string }> {
  const [team] = await sql<{ ownerId: string }[]>`
    select owner_id from teams where id = ${teamId} and deleted_at is null`
  if (!team) throw new ApiError('not_found', 'Team not found')
  let candidate: string
  if (viewerId === team.ownerId) {
    if (!candidateId) throw new ApiError('invalid', 'candidateId: Required for the team owner')
    if (candidateId === viewerId) throw new ApiError('invalid', "candidateId: You can't message yourself")
    candidate = candidateId
  } else {
    if (candidateId && candidateId !== viewerId) throw new ApiError('forbidden', 'Only the team owner picks a candidate')
    candidate = viewerId
  }
  const [link] = await sql`select 1 from join_requests where team_id = ${teamId} and candidate_id = ${candidate} limit 1`
  if (!link) throw new ApiError('forbidden', 'A request or invite is needed before you can message')
  // "on conflict do nothing" makes concurrent opens of the same pair return the one room.
  await sql`
    insert into chat_rooms (kind, team_id, candidate_id) values ('direct', ${teamId}, ${candidate})
    on conflict (team_id, candidate_id) where kind = 'direct' do nothing`
  const [room] = await sql<{ id: string }[]>`
    select id from chat_rooms where kind = 'direct' and team_id = ${teamId} and candidate_id = ${candidate}`
  return { roomId: room.id }
}

/** Creates a team's room; called from createTeam inside its transaction. */
export async function createTeamRoom(tx: Tx, teamId: string): Promise<void> {
  await tx`insert into chat_rooms (kind, team_id) values ('team', ${teamId})`
}
