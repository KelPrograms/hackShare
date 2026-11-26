import { requireUser } from '@/server/auth'
import { listHackathons } from '@/server/hackathons'
import { route } from '@/server/http'

// GET /api/hackathons → Hackathon[] (signed-in), soonest first.
export const GET = route(async (req) => {
  const user = await requireUser(req)
  return listHackathons(user.id)
})
