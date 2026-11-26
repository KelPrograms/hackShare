import { joinRequestInputSchema } from '@/shared/api/teams'
import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { requestToJoin } from '@/server/joinRequests'
import { parseBody, parseIdParam } from '@/server/validate'

// POST /api/teams/:id/requests  { roleId } → JoinRequest (201).
export const POST = route(
  async (req, ctx) => {
    const user = await requireUser(req)
    const id = await parseIdParam(ctx)
    const { roleId } = await parseBody(req, joinRequestInputSchema)
    return requestToJoin(id, user.id, roleId)
  },
  { status: 201 },
)
