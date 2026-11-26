// Hackathons and attendance contract (Feature 2). Imported by the server, the frontend and the tests.

export type Hackathon = {
  id: string
  name: string
  startsOn: string // 'YYYY-MM-DD'
  endsOn: string // 'YYYY-MM-DD'
  location: string
  url: string | null
  maxTeamSize: number
  attendeeCount: number
  attending: boolean // is the viewer attending?
}

export type HackathonDetail = Hackathon & {
  attendees: { id: string; displayName: string; onTeam: boolean }[] // ordered by displayName
}

// Routes (all need sign-in; errors use ApiErrorBody from core.ts):
// GET    /api/hackathons                  → Hackathon[]       ordered by startsOn, then name
// GET    /api/hackathons/:id              → HackathonDetail   404 not_found for an unknown or malformed id
// POST   /api/hackathons/:id/attendance   → Hackathon         mark the caller attending
// DELETE /api/hackathons/:id/attendance   → Hackathon         stop attending
//
// Rules:
// - Attending needs a saved profile (PUT /api/profile) → else 409 profile_required.
// - Attending twice is a no-op (200, same result). Leaving when not attending is also a no-op (200).
// - Leaving while on a team for that hackathon → 409 on_team_for_hackathon (enforced from F3).
// - Leaving cancels the caller's pending requests and invites for that hackathon (added in F3.3).
// - attendees[].onTeam is false until F3 adds teams.
//
// Server reads (src/server/hackathons.ts), for Server Components:
//   listHackathons(viewerId: string): Promise<Hackathon[]>
//   getHackathon(id: string, viewerId: string): Promise<HackathonDetail | null>   (null for unknown/malformed id)
