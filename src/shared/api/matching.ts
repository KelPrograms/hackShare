// Teammate matching contract (Feature 4). Imported by the server, the frontend and the tests.
import type { Direction } from './teams'

export type Suggestion = {
  profileId: string
  displayName: string
  school: string | null
  // The team's open roles this person has skills for; roles ordered by role id, skills by name.
  coveredRoles: { roleId: number; roleName: string; skills: string[] }[]
  matchingSkillCount: number // skills that fall in any open role (sum of coveredRoles[].skills lengths)
  totalSkillCount: number // all of the person's skills
  pending: Direction | null // an existing pending request ('request') or invite ('invite') with this team
}

// GET /api/teams/:id/suggestions → Suggestion[]   (owner only; others 403 forbidden; 404 unknown/deleted team; 401 signed out)
//
// Candidates: attending the team's hackathon, on no team there, not the owner, covering at least one open role
// (a role counts once however many slots of it are open). A team with no open roles gets [].
// Order: coveredRoles.length desc, matchingSkillCount desc, totalSkillCount desc, displayName asc (then id).
//
// Server read (src/server/matching.ts), for Server Components:
//   suggestTeammates(teamId: string, viewerId: string): Promise<Suggestion[]>   (throws 404/403 like the route)
