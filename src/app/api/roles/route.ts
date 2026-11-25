import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { listRoles } from '@/server/profiles'

// GET /api/roles → Role[] (signed-in), ordered by name.
export const GET = route(async (req) => {
  await requireUser(req)
  return listRoles()
})
