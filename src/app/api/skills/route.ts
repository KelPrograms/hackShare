import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { listSkills } from '@/server/profiles'

// GET /api/skills → Skill[] (signed-in), ordered by role name then skill name.
export const GET = route(async (req) => {
  await requireUser(req)
  return listSkills()
})
