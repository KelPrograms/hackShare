import { requireUser } from '@/server/auth'
import { requireHackathonExists } from '@/server/hackathons'
import { route } from '@/server/http'
import { listTeamsForHackathon } from '@/server/teams'
import { parseIdParam } from '@/server/validate'

// GET /api/hackathons/:id/teams → TeamSummary[] (oldest first; 404 for an unknown hackathon).
export const GET = route(async (req, ctx) => {
  await requireUser(req)
  const id = await parseIdParam(ctx)
  await requireHackathonExists(id)
  return listTeamsForHackathon(id)
})
