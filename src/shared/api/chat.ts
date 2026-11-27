// Real-time chat contract (Feature 5). Imported by the server, the frontend and the tests.
import { z } from 'zod'

export type RoomKind = 'team' | 'direct'
export type RoomSummary = {
  id: string
  kind: RoomKind
  teamId: string
  // team room: the team's name. direct room: "<the other person's name> · <team name>".
  title: string
  unreadCount: number // messages from other people after my last read (all of them if I never opened the room)
  lastMessageAt: string | null // ISO 8601, UTC
  readOnly: boolean
}
export type Message = { id: number; roomId: string; senderId: string; senderName: string; body: string; createdAt: string }
export type RoomParticipant = { id: string; displayName: string }
export type RoomDetail = RoomSummary & { participants: RoomParticipant[] } // ordered by displayName

// Routes (all need sign-in → 401; errors use ApiErrorBody from core.ts). Unknown room → 404 not_found;
// a room the caller isn't a participant of → 403 forbidden.
// GET  /api/rooms                                   → RoomSummary[]   (most recent activity first: last message, else room creation)
// GET  /api/rooms/:id/messages?before=<id>&limit=30 → Message[] newest first (no `before` = latest page)
// GET  /api/rooms/:id/messages?after=<id>&limit=30  → Message[] oldest first (reconnect catch-up; page again if you get `limit`)
//      limit: 1–100, default 30. `before` and `after` together → 400 invalid. before ≥ 1; after ≥ 0 (0 = from the start).
// POST /api/rooms/:id/messages { body }            → Message (201)   body is trimmed; 1–2000 chars after trimming (400 invalid);
//                                                                     read-only room → 403 read_only
// POST /api/rooms/:id/read                          → 204 (last_read_at = now())
// POST /api/teams/:id/direct-room { candidateId? }  → { roomId: string } (200, get-or-create)
//      The owner passes candidateId; the candidate omits it. Needs a join request or invite between the team and the
//      candidate (any status), else 403 forbidden. Owner without candidateId → 400 invalid. Unknown team → 404.
// Server reads (src/server/chat.ts): listRooms(viewerId): Promise<RoomSummary[]>
//   getRoom(roomId, viewerId): Promise<RoomDetail | null>   (null for unknown rooms and for non-participants)
// Realtime topic for a room: `room:${roomId}` (private channel: { config: { private: true } }).
//
// Who's in a room:
// - team room: current team members (leavers lose access; new members see the full history). Created with the team.
// - direct room: the team owner + the candidate, while any join request/invite exists between them. It stays open
//   after the candidate joins. Read-only when the latest request/invite between them is declined and the candidate
//   isn't a member, or when the team was deleted.

export const CHAT_LIMITS = { body: 2000, pageSize: 30, maxPageSize: 100 } as const

export const messageInputSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message is empty')
    .max(CHAT_LIMITS.body, `Must be at most ${CHAT_LIMITS.body} characters`),
})

const messageId = z.coerce.number().int().positive()
export const messagesQuerySchema = z
  .object({
    before: messageId.optional(),
    // after=0 means "everything": a client that has seen no messages yet (empty room) catches up from the start.
    after: z.coerce.number().int().min(0).optional(),
    limit: z.coerce.number().int().min(1).max(CHAT_LIMITS.maxPageSize).default(CHAT_LIMITS.pageSize),
  })
  .refine((q) => q.before === undefined || q.after === undefined, 'Use either before or after, not both')

export const directRoomInputSchema = z.object({ candidateId: z.uuid().optional() })

export type MessagesQuery = z.output<typeof messagesQuerySchema>
