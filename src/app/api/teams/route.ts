import { teamInputSchema } from '@/shared/api/teams'
import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { createTeam } from '@/server/teams'
import { parseBody } from '@/server/validate'

// POST /api/teams  TeamInput → Team (201). The caller becomes the owner and first member.
export const POST = route(
  async (req) => {
    const user = await requireUser(req)
    const input = await parseBody(req, teamInputSchema)
    return createTeam(user.id, input)
  },
  { status: 201 },
)
