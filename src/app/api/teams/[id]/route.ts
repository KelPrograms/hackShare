import { teamUpdateSchema } from '@/shared/api/teams'
import { requireUser } from '@/server/auth'
import { ApiError, route } from '@/server/http'
import { deleteTeam, getTeam, updateTeam } from '@/server/teams'
import { parseBody, parseIdParam } from '@/server/validate'

// GET /api/teams/:id → Team (404 for unknown or deleted teams).
export const GET = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  const team = await getTeam(id, user.id)
  if (!team) throw new ApiError('not_found', 'Team not found')
  return team
})

// PATCH /api/teams/:id  TeamUpdate → Team (owner).
export const PATCH = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  const input = await parseBody(req, teamUpdateSchema)
  return updateTeam(id, user.id, input)
})

// DELETE /api/teams/:id → 204 (owner; pending requests and invites become cancelled).
export const DELETE = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  await deleteTeam(id, user.id)
})
