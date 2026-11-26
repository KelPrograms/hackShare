// Teams, join requests and invites contract (Feature 3). Imported by the server, the frontend and the tests.
import { z } from 'zod'

export type Direction = 'request' | 'invite' // request = candidate asks the team; invite = the owner asks a candidate
export type JoinStatus = 'pending' | 'accepted' | 'declined' | 'cancelled'
export type OpenRole = { id: string; roleId: number; roleName: string } // one row per needed slot
export type TeamMember = { profileId: string; displayName: string; roleId: number; roleName: string; isOwner: boolean }
export type TeamSummary = {
  id: string
  hackathonId: string
  hackathonName: string
  name: string
  ownerId: string
  memberCount: number
  maxTeamSize: number
  openRoles: OpenRole[] // ordered by role id
}
export type JoinRequest = {
  id: string
  teamId: string
  teamName: string
  hackathonId: string
  candidateId: string
  candidateName: string
  roleId: number
  roleName: string
  direction: Direction
  status: JoinStatus
  createdAt: string // ISO 8601, UTC
}
export type Team = TeamSummary & {
  description: string
  members: TeamMember[] // owner first, then by join time
  // pending: the viewer's own pending request or invite with this team (as candidate), else null.
  viewer: { isOwner: boolean; isMember: boolean; pending: JoinRequest | null }
}
export type TeamInput = { hackathonId: string; name: string; description: string; ownerRoleId: number; openRoleIds: number[] }
export type TeamUpdate = { name?: string; description?: string; openRoleIds?: number[] }
// incoming = pending items waiting on my decision (requests to teams I own, invites to me), newest first.
// outgoing = items I started (my requests, invites my teams sent), any status, pending first then newest first.
export type Inbox = { incoming: JoinRequest[]; outgoing: JoinRequest[] }

// Routes (all need sign-in → 401 unauthorized; errors use ApiErrorBody from core.ts):
// POST   /api/teams                      TeamInput → Team (201)
// GET    /api/teams/:id                  → Team                       (404 not_found, also for a deleted team)
// PATCH  /api/teams/:id                  TeamUpdate → Team            (owner)
// DELETE /api/teams/:id                  → 204                        (owner; cancels pending)
// GET    /api/hackathons/:id/teams       → TeamSummary[]              (oldest first; 404 unknown hackathon)
// POST   /api/teams/:id/requests         { roleId } → JoinRequest (201)
// POST   /api/teams/:id/invites          { candidateId, roleId } → JoinRequest (201)   (owner)
// POST   /api/join-requests/:id/accept | decline | cancel → JoinRequest
// POST   /api/teams/:id/leave            → 204                        (member, not owner)
// GET    /api/inbox                      → Inbox
//
// Rules (error codes from core.ts):
// - Owner and candidates need a saved profile (409 profile_required) and must attend the team's hackathon
//   (409 not_attending). One team per person per hackathon: already on a team there → 409 on_team_for_hackathon;
//   already a member of this very team → 409 already_on_team.
// - Create: the owner becomes a member with ownerRoleId. 1 + openRoleIds.length must be ≤ the hackathon's
//   maxTeamSize (400 invalid). openRoleIds may repeat (two Backend slots = [2, 2]). Unknown role id → 400 invalid.
//   Creating a team cancels the owner's other pending requests/invites at that hackathon.
// - Request/invite: roleId must be one of the team's open roles (409 role_filled); full team → 409 team_full;
//   a pending item already exists between this team and candidate (either direction) → 409 duplicate_pending.
//   Invites: only the owner (403 forbidden).
// - Accept/decline: a request is decided by the team owner, an invite by the candidate (403 forbidden otherwise).
//   Cancel: a request by the candidate, an invite by the team owner (403 forbidden otherwise).
//   Item not pending → 409 not_pending; unknown id → 404 not_found.
// - Accept: full → 409 team_full; role no longer open → 409 role_filled; candidate joined another team at the
//   hackathon meanwhile → 409 already_on_team. On success the role's open slot is removed and the candidate's
//   other pending items at that hackathon become cancelled.
// - PATCH (owner, else 403): openRoleIds replaces all open slots; members + open slots ≤ maxTeamSize (400 invalid).
//   Pending items for a role that's no longer open stay pending, but accepting them → 409 role_filled.
// - DELETE (owner, else 403): the team disappears (404 afterwards), members are freed, pending items → cancelled.
// - Leave (member): their role's slot reopens. Owner → 403 forbidden (delete the team instead); not a member → 403.
// - Leaving a hackathon while on a team there → 409 on_team_for_hackathon; otherwise it cancels the person's
//   pending requests/invites there. HackathonDetail attendees' onTeam is true for people on a team there.
//
// Server reads (src/server/teams.ts, src/server/joinRequests.ts), for Server Components:
//   getTeam(id: string, viewerId: string): Promise<Team | null>
//   listTeamsForHackathon(hackathonId: string): Promise<TeamSummary[]>
//   getInbox(viewerId: string): Promise<Inbox>

export const TEAM_LIMITS = { name: 60, description: 1000, openRoles: 7 } as const

const roleId = z.number().int().positive()
const openRoleIds = z.array(roleId).max(TEAM_LIMITS.openRoles, `At most ${TEAM_LIMITS.openRoles} open roles`)
const name = z
  .string()
  .trim()
  .min(1, 'Team name is required')
  .max(TEAM_LIMITS.name, `Must be at most ${TEAM_LIMITS.name} characters`)
const description = z
  .string()
  .trim()
  .max(TEAM_LIMITS.description, `Must be at most ${TEAM_LIMITS.description} characters`)

/** Validates a TeamInput. The server also checks role ids exist and the size limit (400 invalid). */
export const teamInputSchema = z.object({
  hackathonId: z.uuid(),
  name,
  description: description.default(''),
  ownerRoleId: roleId,
  openRoleIds,
})
export const teamUpdateSchema = z.object({
  name: name.optional(),
  description: description.optional(),
  openRoleIds: openRoleIds.optional(),
})
export const joinRequestInputSchema = z.object({ roleId })
export const inviteInputSchema = z.object({ candidateId: z.uuid(), roleId })

export type TeamData = z.output<typeof teamInputSchema>
export type TeamUpdateData = z.output<typeof teamUpdateSchema>
