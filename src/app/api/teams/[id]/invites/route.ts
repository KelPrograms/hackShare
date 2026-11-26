import { inviteInputSchema } from '@/shared/api/teams'
import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { inviteToTeam } from '@/server/joinRequests'
import { parseBody, parseIdParam } from '@/server/validate'

// POST /api/teams/:id/invites  { candidateId, roleId } → JoinRequest (201). Owner only.
export const POST = route(
  async (req, ctx) => {
    const user = await requireUser(req)
    const id = await parseIdParam(ctx)
    const { candidateId, roleId } = await parseBody(req, inviteInputSchema)
    return inviteToTeam(id, user.id, candidateId, roleId)
  },
  { status: 201 },
)
