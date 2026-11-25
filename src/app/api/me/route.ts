import { requireUser } from '@/server/auth'
import { route } from '@/server/http'

// GET /api/me → { user }. 401 when signed out. (F1 adds the caller's profile.)
export const GET = route(async (req) => {
  const user = await requireUser(req)
  return { user }
})
