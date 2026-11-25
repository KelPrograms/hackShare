import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { getMe } from '@/server/profiles'

// GET /api/me → Me ({ user, profile }); profile is null until the user saves one. 401 when signed out.
export const GET = route(async (req) => {
  const user = await requireUser(req)
  return getMe(user)
})
