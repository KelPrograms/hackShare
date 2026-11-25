import { requireUser } from '@/server/auth'
import { ApiError, route } from '@/server/http'
import { getProfile } from '@/server/profiles'
import { parseIdParam } from '@/server/validate'

// GET /api/profiles/:id → Profile (signed-in users only). 404 when that person has no profile.
export const GET = route(async (req, ctx) => {
  await requireUser(req)
  const id = await parseIdParam(ctx)
  const profile = await getProfile(id)
  if (!profile) throw new ApiError('not_found', 'Profile not found')
  return profile
})
