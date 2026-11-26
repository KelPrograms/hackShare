import { requireUser } from '@/server/auth'
import { getHackathon } from '@/server/hackathons'
import { ApiError, route } from '@/server/http'
import { parseIdParam } from '@/server/validate'

// GET /api/hackathons/:id → HackathonDetail (signed-in). 404 for an unknown id.
export const GET = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  const hackathon = await getHackathon(id, user.id)
  if (!hackathon) throw new ApiError('not_found', 'Hackathon not found')
  return hackathon
})
