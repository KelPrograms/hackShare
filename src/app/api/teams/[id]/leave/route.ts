import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { leaveTeam } from '@/server/teams'
import { parseIdParam } from '@/server/validate'

// POST /api/teams/:id/leave → 204 (member, not owner). Their role's slot reopens.
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  await leaveTeam(id, user.id)
})
