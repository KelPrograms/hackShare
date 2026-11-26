import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { suggestTeammates } from '@/server/matching'
import { parseIdParam } from '@/server/validate'

// GET /api/teams/:id/suggestions → Suggestion[] (owner only; 403 for others, 404 unknown team).
export const GET = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  return suggestTeammates(id, user.id)
})
