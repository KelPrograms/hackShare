import { requireUser } from '@/server/auth'
import { attendHackathon, leaveHackathon } from '@/server/hackathons'
import { route } from '@/server/http'
import { parseIdParam } from '@/server/validate'

// POST /api/hackathons/:id/attendance → Hackathon. Attend (no-op if already attending; 409 profile_required).
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  return attendHackathon(id, user.id)
})

// DELETE /api/hackathons/:id/attendance → Hackathon. Stop attending (no-op if not attending).
export const DELETE = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  return leaveHackathon(id, user.id)
})
